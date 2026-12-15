import { readAutomation, type Ctx } from "@cordpilot/core";
import { voiceRooms as rooms } from "@cordpilot/db";
import { and, eq } from "drizzle-orm";
import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits as P,
  type ButtonInteraction,
  type Guild,
  type GuildMember,
  type Interaction,
  type ModalSubmitInteraction,
  type UserSelectMenuInteraction,
  type VoiceChannel,
  type VoiceState,
} from "discord.js";

type Room = typeof rooms.$inferSelect;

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

// Button ids are stored in messages of open rooms, so existing numbers keep their meaning.
const BUTTONS = [
  ["0", "名前・人数", "Name & limit"],
  ["1", "入室制限を切替", "Toggle lock"],
  ["3", "表示を切替", "Toggle visibility"],
  ["4", "招待", "Invite"],
  ["5", "退出させる", "Remove"],
  ["2", "オーナー移譲", "Transfer"],
] as const;

function panel(ja: boolean) {
  const buttons = BUTTONS.map(([id, label, en]) => ({
    type: 2 as const,
    style: 2 as const,
    label: ja ? label : en,
    custom_id: "room:" + id,
  }));
  return {
    content: ja ? "部屋のオーナーが操作できます。" : "Room owner controls",
    components: [buttons.slice(0, 3), buttons.slice(3)].map((components) => ({ type: 1 as const, components })),
  };
}

const claim = (ctx: Ctx, room: Room, owner: string) =>
  ctx.db
    .update(rooms)
    .set({ owner })
    .where(and(eq(rooms.channel, room.channel), eq(rooms.owner, room.owner)));

async function leave(ctx: Ctx, g: Guild, room: Room, member: string, ja: boolean) {
  const channel = g.channels.cache.get(room.channel);
  if (channel?.type !== ChannelType.GuildVoice || !channel.members.size) return remove(ctx, g, room.channel);
  if (room.owner !== member || channel.members.has(member)) return;
  for (const next of channel.members.filter((m) => !m.user.bot).values()) {
    // An account can own one room per server.
    const busy = await ctx.db.query.voiceRooms.findFirst({
      where: and(eq(rooms.guild, g.id), eq(rooms.owner, next.id)),
    });
    if (busy) continue;
    await claim(ctx, room, next.id);
    await channel.send({
      content: ja ? `<@${next.id}> が新しいオーナーになりました。` : `<@${next.id}> now owns this room.`,
      allowedMentions: { parse: [] },
    });
    return;
  }
}

export async function voiceChange(ctx: Ctx, a: VoiceState, b: VoiceState) {
  const g = b.guild,
    m = b.member;
  if (a.channelId === b.channelId) return;
  const c = await readAutomation(ctx, g.id);
  const ja = c.profile.language === "ja";
  const left = a.channelId && (await find(ctx, g.id, a.channelId));
  if (left) await leave(ctx, g, left, b.id, ja);
  const lobby = c.voiceOn && c.lobbies.find((l) => l.lobby === b.channelId);
  if (!lobby || !b.channel || !m || m.user.bot) return;
  const prior = await ctx.db.query.voiceRooms.findFirst({ where: and(eq(rooms.guild, g.id), eq(rooms.owner, m.id)) });
  if (prior && g.channels.cache.has(prior.channel)) {
    await m.voice.setChannel(prior.channel);
    return;
  }
  const room = await g.channels.create({
    name: lobby.name.replaceAll("{user}", m.displayName).slice(0, 100),
    type: ChannelType.GuildVoice,
    userLimit: lobby.limit,
    parent: lobby.category ?? b.channel.parentId,
    permissionOverwrites: b.channel.permissionOverwrites.cache.map((o) => ({
      id: o.id,
      type: o.type,
      allow: o.allow,
      deny: o.deny,
    })),
  });
  try {
    await ctx.db.insert(rooms).values({ guild: g.id, channel: room.id, owner: m.id, lobby: lobby.lobby });
    if (m.voice.channelId !== lobby.lobby) throw Error();
    await room.send(panel(ja));
    await m.voice.setChannel(room);
  } catch {
    if (!room.members.size) {
      await room.delete();
      await ctx.db.delete(rooms).where(eq(rooms.channel, room.id));
    }
    throw Error("Could not create room");
  }
}

async function toggle(ctx: Ctx, room: VoiceChannel, key: "locked" | "hidden", on: boolean) {
  const [flag, name] = key === "locked" ? ([P.Connect, "Connect"] as const) : ([P.ViewChannel, "ViewChannel"] as const);
  const everyone = room.guild.id;
  const overwrite = room.permissionOverwrites.cache.get(everyone);
  if (on && (overwrite?.deny.has(flag) || overwrite?.allow.has(flag))) throw Error();
  // Without their own permission, the people inside and the bot would lose the room and its controls.
  if (on)
    for (const id of [room.guild.client.user.id, ...room.members.filter((m) => !m.user.bot).keys()])
      await room.permissionOverwrites.edit(id, { ViewChannel: true, Connect: true });
  await room.permissionOverwrites.edit(everyone, { [name]: on ? false : null });
  await ctx.db
    .update(rooms)
    .set({ [key]: on })
    .where(eq(rooms.channel, room.id));
}

async function invite(room: VoiceChannel, row: Room, member: GuildMember) {
  const lobby = row.lobby ? room.guild.channels.cache.get(row.lobby) : undefined;
  // Whoever may not enter the lobby was kept out by the server's own settings.
  if (!lobby?.permissionsFor(member)?.has(P.ViewChannel | P.Connect)) throw Error();
  await room.permissionOverwrites.edit(member, { ViewChannel: true, Connect: true });
}

async function expel(room: VoiceChannel, member: GuildMember) {
  if (!room.members.has(member.id) || room.permissionsFor(member).has(P.ManageChannels)) throw Error();
  await room.permissionOverwrites.edit(member, { ViewChannel: null, Connect: false });
  await member.voice.disconnect();
}

async function select(ctx: Ctx, i: UserSelectMenuInteraction<"cached">, room: VoiceChannel, row: Room) {
  const member = i.members.first();
  if (!member || member.user.bot || member.id === row.owner) throw Error();
  if (i.customId === "room:invite") return invite(room, row, member);
  if (i.customId === "room:remove") return expel(room, member);
  if (!room.members.has(member.id)) throw Error();
  await claim(ctx, row, member.id);
}

const PICKERS: Record<string, [string, string, string]> = {
  "room:2": ["room:owner", "新しいオーナーにする、入室中の人を選択", "Select the new owner, someone in this room"],
  "room:4": ["room:invite", "入室できるようにする人を選択", "Select who may enter"],
  "room:5": [
    "room:remove",
    "退出させる人を選択（この部屋に入り直せなくなります）",
    "Select who to remove. They cannot come back to this room.",
  ],
};

const editor = (room: VoiceChannel, ja: boolean) => ({
  title: ja ? "部屋の設定" : "Room settings",
  custom_id: "room:edit",
  components: [room.name, String(room.userLimit)].map((value, k) => ({
    type: 1 as const,
    components: [
      {
        type: 4 as const,
        custom_id: String(k),
        style: 1 as const,
        label: k ? "0–99" : ja ? "部屋名" : "Name",
        max_length: k ? 2 : 100,
        value,
        required: true,
      },
    ],
  })),
});

type Control = ButtonInteraction<"cached"> | ModalSubmitInteraction<"cached"> | UserSelectMenuInteraction<"cached">;

async function change(ctx: Ctx, i: Control, room: VoiceChannel, row: Room) {
  if (i.isModalSubmit()) {
    const limit = i.fields.getTextInputValue("1");
    if (!/^\d{1,2}$/.test(limit)) throw Error();
    await room.edit({ name: i.fields.getTextInputValue("0").trim(), userLimit: Number(limit) });
  } else if (i.isUserSelectMenu()) await select(ctx, i, room, row);
  else if (i.customId === "room:3") await toggle(ctx, room, "hidden", !row.hidden);
  else await toggle(ctx, room, "locked", !row.locked);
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
    await i.showModal(editor(room, ja));
    return true;
  }
  const picker = i.isButton() && PICKERS[i.customId];
  if (picker) {
    const [custom_id, content, en] = picker;
    await i.reply({
      flags,
      content: ja ? content : en,
      components: [{ type: 1, components: [{ type: 5, custom_id }] }],
    });
    return true;
  }
  await i.deferReply({ flags });
  try {
    await change(ctx, i, room, row);
    await i.editReply(ja ? "更新しました。" : "Updated.");
  } catch {
    await i.editReply(
      ja ? "変更できません。入力と既存の権限を確認してください。" : "Check inputs and existing permissions.",
    );
  }
  return true;
}
