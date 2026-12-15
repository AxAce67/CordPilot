import { readAutomation, type Ctx } from "@cordpilot/core";
import { voiceRooms as rooms } from "@cordpilot/db";
import { and, eq } from "drizzle-orm";
import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits as P,
  type VoiceChannel,
  type VoiceState,
  type Interaction,
  type Guild,
} from "discord.js";

const find = (ctx: Ctx, guild: string, id: string) =>
  ctx.db.query.voiceRooms.findFirst({ where: and(eq(rooms.guild, guild), eq(rooms.channel, id)) });
async function remove(ctx: Ctx, g: Guild, id: string) {
  if (!g.available) return;
  const c = g.channels.cache.get(id);
  if (c) {
    if (c.type !== ChannelType.GuildVoice || c.members.size) return;
    await c.delete("Empty CordPilot room");
  }
  await ctx.db.delete(rooms).where(and(eq(rooms.guild, g.id), eq(rooms.channel, id)));
}
export async function cleanRooms(ctx: Ctx, g: Guild) {
  for (const room of await ctx.db.select().from(rooms).where(eq(rooms.guild, g.id))) await remove(ctx, g, room.channel);
}
function panel(ja: boolean) {
  const labels = ja ? ["名前・人数", "入室制限を切替", "オーナー移譲"] : ["Name & limit", "Toggle lock", "Transfer"];
  return {
    content: ja ? "部屋のオーナーが操作できます。" : "Room owner controls",
    components: [
      {
        type: 1 as const,
        components: labels.map((label, i) => ({ type: 2 as const, style: 2 as const, label, custom_id: "room:" + i })),
      },
    ],
  };
}
export async function voiceChange(ctx: Ctx, a: VoiceState, b: VoiceState) {
  const g = b.guild,
    m = b.member;
  if (a.channelId === b.channelId) return;
  if (a.channelId && (await find(ctx, g.id, a.channelId))) await remove(ctx, g, a.channelId);
  if (!b.channel || !m || m.user.bot) return;
  const c = await readAutomation(ctx, g.id);
  if (!c.voiceOn || !c.voice || c.voice.lobby !== b.channelId) return;
  const prior = await ctx.db.query.voiceRooms.findFirst({ where: and(eq(rooms.guild, g.id), eq(rooms.owner, m.id)) });
  if (prior && g.channels.cache.has(prior.channel)) {
    await m.voice.setChannel(prior.channel);
    return;
  }
  const room = await g.channels.create({
    name: c.voice.name.replaceAll("{user}", m.displayName).slice(0, 100),
    type: ChannelType.GuildVoice,
    userLimit: c.voice.limit,
    parent: b.channel.parentId,
    permissionOverwrites: b.channel.permissionOverwrites.cache.map((o) => ({
      id: o.id,
      type: o.type,
      allow: o.allow,
      deny: o.deny,
    })),
  });
  try {
    await ctx.db.insert(rooms).values({ guild: g.id, channel: room.id, owner: m.id });
    if (m.voice.channelId !== c.voice.lobby) throw Error();
    await room.send(panel(c.profile.language === "ja"));
    await m.voice.setChannel(room);
  } catch {
    if (!room.members.size) {
      await room.delete();
      await ctx.db.delete(rooms).where(eq(rooms.channel, room.id));
    }
    throw Error("Could not create room");
  }
}
async function toggle(ctx: Ctx, room: VoiceChannel, locked: boolean) {
  const everyone = room.guild.id;
  const overwrite = room.permissionOverwrites.cache.get(everyone);
  if (!locked && (overwrite?.deny.has(P.Connect) || overwrite?.allow.has(P.Connect))) throw Error();
  await room.permissionOverwrites.edit(everyone, { Connect: locked ? null : false });
  await ctx.db.update(rooms).set({ locked: !locked }).where(eq(rooms.channel, room.id));
}
export async function roomInteraction(ctx: Ctx, i: Interaction) {
  if (
    !(i.isButton() || i.isModalSubmit() || i.isUserSelectMenu()) ||
    !i.customId.startsWith("room:") ||
    !i.inCachedGuild()
  )
    return false;
  const room = i.channel;
  const ja = i.locale === "ja",
    flags = MessageFlags.Ephemeral;
  const row = room ? await find(ctx, i.guildId, room.id) : undefined;
  if (!row || room?.type !== ChannelType.GuildVoice || row.owner !== i.user.id || !room.members.has(i.user.id)) {
    await i.reply({
      flags,
      content: ja ? "入室中のオーナー専用です。" : "Only the current owner in this room can do this.",
    });
    return true;
  }
  if (i.isButton() && i.customId === "room:0") {
    await i.showModal({
      title: ja ? "部屋の設定" : "Room settings",
      custom_id: "room:edit",
      components: [room.name, String(room.userLimit)].map((value, k) => ({
        type: 1,
        components: [
          {
            type: 4,
            custom_id: String(k),
            style: 1,
            label: k ? "0–99" : ja ? "部屋名" : "Name",
            max_length: k ? 2 : 100,
            value,
            required: true,
          },
        ],
      })),
    });
    return true;
  }
  if (i.isButton() && i.customId === "room:2") {
    await i.reply({
      flags,
      content: ja ? "入室中の人を選択" : "Select someone in this room",
      components: [{ type: 1, components: [{ type: 5, custom_id: "room:owner" }] }],
    });
    return true;
  }
  await i.deferReply({ flags });
  try {
    if (i.isModalSubmit()) {
      const limit = i.fields.getTextInputValue("1");
      if (!/^\d{1,2}$/.test(limit)) throw Error();
      await room.edit({ name: i.fields.getTextInputValue("0").trim(), userLimit: Number(limit) });
    } else if (i.isUserSelectMenu()) {
      const user = room.members.get(i.values[0]!);
      if (!user || user.user.bot) throw Error();
      await ctx.db
        .update(rooms)
        .set({ owner: user.id })
        .where(and(eq(rooms.channel, room.id), eq(rooms.owner, i.user.id)));
    } else await toggle(ctx, room, row.locked);
    await i.editReply(ja ? "更新しました。" : "Updated.");
  } catch {
    await i.editReply(
      ja ? "変更できません。入力と既存の権限を確認してください。" : "Check inputs and existing permissions.",
    );
  }
  return true;
}
