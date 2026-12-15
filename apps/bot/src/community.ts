import {
  census,
  enroll,
  pressGate,
  postControl,
  renderNotice,
  changeCommunityRole,
  readCommunity,
  type Ctx,
} from "@cordpilot/core";
import {
  MessageFlags,
  type GuildMember,
  type PartialGuildMember,
  type Interaction,
  type ButtonInteraction,
} from "discord.js";

type Card = NonNullable<NonNullable<Awaited<ReturnType<typeof readCommunity>>>["dm"]>;
function payload(note: Card, m: GuildMember | PartialGuildMember) {
  return {
    embeds: [
      {
        ...renderNotice(note, m.user.username, m.guild.name, m.guild.memberCount),
        color: parseInt(note.color.slice(1), 16),
        image: note.image ? { url: note.image } : undefined,
      },
    ],
    components: note.link
      ? [
          {
            type: 1 as const,
            components: [{ type: 2 as const, style: 5 as const, url: note.link.url, label: note.link.label }],
          },
        ]
      : undefined,
    allowedMentions: { parse: [] },
  };
}
export async function communityEvent(
  ctx: Ctx,
  m: GuildMember | PartialGuildMember,
  event: "welcome" | "leave",
  raid = false,
) {
  const guild = m.guild;
  await census(ctx, guild.id, guild.memberCount, event).catch(() => console.error("census failed"));
  if (m.user.bot) return;
  const config = await readCommunity(ctx, guild.id);
  if (!config) return;
  const note = config[event];
  const tasks: Promise<unknown>[] = [];
  if (note)
    tasks.push(
      guild.channels.fetch(note.channelId).then((c) => (c?.isSendable() ? c.send(payload(note, m)) : undefined)),
    );
  if (event === "welcome") {
    if (config.verification && m.joinedAt)
      tasks.push(enroll(ctx, guild.id, m.id, m.joinedAt, m.user.createdTimestamp, config.verification, raid));
    if (config.dm) tasks.push(m.user.send(payload(config.dm, m)));
    if (config.joinRole) tasks.push(changeCommunityRole(ctx, guild.id, m.id, config.joinRole, false));
  }
  await Promise.all(tasks);
}
async function verify(ctx: Ctx, i: ButtonInteraction) {
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const ja = i.locale === "ja";
  try {
    const result = await pressGate(ctx, i.guildId!, i.user.id, i.channelId, i.message.id);
    const url = (process.env.PUBLIC_URL ?? "http://localhost:4310").replace(/\/+$/, "");
    await i.editReply(
      result === "verified"
        ? ja
          ? "認証しました。"
          : "Verified."
        : result === "review"
          ? ja
            ? "審査を申請しました。"
            : "Submitted for review."
          : (ja ? "同じDiscordアカウントで認証してください。" : "Verify with this Discord account.") +
            "\n<" +
            url +
            "/verify/" +
            i.guildId +
            "/" +
            result +
            ">",
    );
  } catch {
    await i.editReply(
      ja
        ? "認証できません。申請状況と期限、Discordのルール同意を確認してください。"
        : "Unable to verify. Check your request, deadline and Discord rules screening.",
    );
  }
  return true;
}
export async function roleInteraction(ctx: Ctx, i: Interaction) {
  if (i.guildId && i.isButton() && i.customId === "cp-verify") return verify(ctx, i);
  if (!(i.isButton() || i.isStringSelectMenu()) || !/^(cp-role:|post:)/.test(i.customId) || !i.guildId) return false;
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const ja = i.locale === "ja";
  try {
    let id: string | undefined;
    let toggle = true;
    if (i.customId.startsWith("post:")) {
      const item = await postControl(ctx, i.guildId, i.channelId, i.message.id, i.customId);
      if (item?.type === "menu" && i.isStringSelectMenu() && item.roles.includes(i.values[0] ?? "")) id = i.values[0];
      if (item && "role" in item && i.isButton()) {
        id = item.role;
        toggle = item.type !== "agree";
      }
    } else {
      const panel = (await readCommunity(ctx, i.guildId))?.panels[0];
      id = i.isButton() ? i.customId.slice(8) : i.values[0];
      if (
        !panel ||
        panel.messageId !== i.message.id ||
        panel.channelId !== i.channelId ||
        !id ||
        !panel.roleIds.includes(id)
      )
        throw new Error();
    }
    if (!id) throw new Error();
    const added = await changeCommunityRole(ctx, i.guildId, i.user.id, id, toggle);
    await i.editReply(
      added ? (ja ? "ロールを追加しました" : "Role added") : ja ? "ロールを外しました" : "Role removed",
    );
  } catch {
    await i.editReply(ja ? "ロールを変更できませんでした" : "Role unavailable");
  }
  return true;
}
