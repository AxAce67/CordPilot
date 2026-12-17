import {
  awardXp,
  levelOf,
  memberLeft,
  memberRank,
  pruneLevels,
  levelsProfile,
  readLevels,
  safeFailure,
  syncRewards,
  topMembers,
  translate,
  type Award,
  type Ctx,
  type Key,
  type LevelSettings,
} from "@cordpilot/core";
import { guildCommands, moduleConfigs } from "@cordpilot/db";
import { eq } from "drizzle-orm";
import {
  Events,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type Client,
  type Guild,
  type GuildBasedChannel,
  type GuildMember,
} from "discord.js";
import { named } from "./commands";

const MINUTE = 60_000;
const ROLE_RETRY_MS = 10 * MINUTE;
const TOP = 10;

const COMMANDS = [
  named(new SlashCommandBuilder(), "rank", "Show your level or someone else's").addUserOption((o) =>
    named(o, "user", "Member"),
  ),
  named(new SlashCommandBuilder(), "leaderboard", "Show the members with the highest levels"),
].map((c) => c.toJSON());
const isOurs = (name: string) => COMMANDS.some((c) => c.name === name);

async function customNames(ctx: Ctx, guild: string) {
  const rows = await ctx.db.select({ id: guildCommands.id }).from(guildCommands).where(eq(guildCommands.guild, guild));
  return new Set(rows.map((r) => r.id));
}

// A server's own /rank or /leaderboard command is left alone.
async function syncLevelCommands(ctx: Ctx, g: Guild, on: boolean) {
  const [live, custom] = await Promise.all([g.commands.fetch(), customNames(ctx, g.id)]);
  for (const command of COMMANDS) {
    const existing = live.find((c) => c.name === command.name);
    if (existing && custom.has(existing.id)) continue;
    if (on && !existing) await g.commands.create(command);
    if (!on && existing) await existing.delete();
  }
}

/** Whether someone in this channel gets XP. */
export function earns(config: LevelSettings, member: GuildMember, channel: GuildBasedChannel) {
  const places = [channel.id, channel.parentId, channel.parent?.parentId];
  return (
    !member.user.bot &&
    !places.some((id) => id && config.excludeChannels.includes(id)) &&
    !config.excludeRoles.some((id) => member.roles.cache.has(id))
  );
}

const bar = (part: number) => "▰".repeat(Math.round(part * 12)).padEnd(12, "▱");

export async function levelCommand(ctx: Ctx, i: ChatInputCommandInteraction<"cached">) {
  if (!isOurs(i.commandName) || (await customNames(ctx, i.guildId)).has(i.commandId)) return false;
  await i.deferReply();
  const profile = await levelsProfile(ctx, i.guildId);
  const say = (key: Key, vars?: Record<string, unknown>) => translate(profile.language, key, vars);
  const embed = (title: string, description: string) =>
    i.editReply({
      embeds: [{ title, description, color: parseInt(profile.color.slice(1), 16) }],
      allowedMentions: { parse: [] },
    });
  if (i.commandName === "leaderboard") {
    const top = await topMembers(ctx, i.guildId, TOP);
    const lines = top.map((m, n) => `${n + 1}. <@${m.user}> · ${say("Level {level}", { level: m.level })}`);
    await embed(say("Leaderboard"), lines.join("\n") || say("Nobody has earned XP yet."));
    return true;
  }
  const user = i.options.getUser("user") ?? i.user;
  const rank = await memberRank(ctx, i.guildId, user.id);
  const name =
    i.options.getMember("user")?.displayName ?? (user.id === i.user.id ? i.member.displayName : user.username);
  await embed(
    name,
    rank
      ? [
          say("Level {level} · Rank {rank}", { level: rank.level, rank: rank.rank }),
          `${bar(rank.into / rank.needed)} ${rank.into} / ${rank.needed} XP`,
        ].join("\n")
      : say("No XP yet."),
  );
  return true;
}

/** Turns messages and time in voice into XP, level-up messages and reward roles. */
export function levels(ctx: Ctx, client: Client) {
  const configs = new Map<string, { version: number; config: LevelSettings }>();
  const rested = new Map<string, number>();
  const fail = (e: unknown) => console.error("levels failed", safeFailure(e));

  const resting = (key: string, ms: number) => {
    const now = Date.now();
    if ((rested.get(key) ?? 0) > now) return true;
    rested.set(key, now + ms);
    return false;
  };

  const reward = async (member: GuildMember, config: LevelSettings, level: number) => {
    if ((rested.get("roles:" + member.guild.id) ?? 0) > Date.now()) return [];
    try {
      const roles = [...member.roles.cache.keys()];
      return await syncRewards(ctx, member.guild.id, { id: member.id, roles }, config, level);
    } catch (e) {
      // Usually a role above the bot's own, which would fail again for every message.
      resting("roles:" + member.guild.id, ROLE_RETRY_MS);
      fail(e);
      return [];
    }
  };

  const announce = async (
    member: GuildMember,
    config: LevelSettings,
    here: GuildBasedChannel,
    level: number,
    roles: string[],
  ) => {
    if (config.notice === "off") return;
    const channel = config.notice === "here" ? here : member.guild.channels.cache.get(config.channel ?? "");
    if (!channel?.isSendable()) return;
    const { language } = await levelsProfile(ctx, member.guild.id);
    const lines = [
      translate(language, "{user} reached level {level}!", { user: `<@${member.id}>`, level }),
      ...(roles.length
        ? [translate(language, "New role: {roles}", { roles: roles.map((id) => `<@&${id}>`).join(" ") })]
        : []),
    ];
    await channel.send({ content: lines.join("\n"), allowedMentions: { users: [member.id] } });
  };

  const award = async (
    g: Guild,
    config: LevelSettings,
    earners: { member: GuildMember; channel: GuildBasedChannel }[],
    xp: number,
  ) => {
    const awards: Award[] = earners.map(({ member }) => ({ user: member.id, name: member.displayName, xp }));
    for (const total of await awardXp(ctx, g.id, awards)) {
      const { member, channel } = earners.find((e) => e.member.id === total.user)!;
      const { level } = levelOf(total.xp);
      const roles = await reward(member, config, level);
      if (level > levelOf(total.xp - xp).level) await announce(member, config, channel, level, roles).catch(fail);
    }
  };

  const active = (guild: string) => {
    const config = configs.get(guild)?.config;
    return config?.on ? config : undefined;
  };

  client.on(Events.MessageCreate, (m) => {
    const config = active(m.guildId ?? "");
    if (!config?.messageXp || !m.inGuild() || !m.member || m.webhookId || m.system) return;
    if (!earns(config, m.member, m.channel) || resting(`${m.guildId}:${m.author.id}`, MINUTE)) return;
    void award(m.guild, config, [{ member: m.member, channel: m.channel }], config.messageXp).catch(fail);
  });

  const sampleVoice = async (g: Guild) => {
    const config = active(g.id);
    if (!config?.voiceXp) return;
    const earners = [];
    for (const channel of g.channels.cache.values()) {
      if (!channel.isVoiceBased() || channel.id === g.afkChannelId) continue;
      const people = [...channel.members.values()].filter((member) => !member.user.bot && !member.voice.deaf);
      if (people.length < 2) continue;
      for (const member of people) if (earns(config, member, channel)) earners.push({ member, channel });
    }
    await award(g, config, earners, config.voiceXp);
  };

  const refresh = async () => {
    const rows = await ctx.db
      .select({ guild: moduleConfigs.guildId, updated: moduleConfigs.updatedAt })
      .from(moduleConfigs)
      .where(eq(moduleConfigs.module, "levels"));
    for (const { guild, updated } of rows) {
      const g = client.guilds.cache.get(guild);
      if (!g?.available || configs.get(guild)?.version === +updated) continue;
      const config = await readLevels(ctx, guild);
      await syncLevelCommands(ctx, g, config.on).catch(fail);
      configs.set(guild, { version: +updated, config });
    }
  };

  client.on(Events.GuildMemberRemove, (m) => void memberLeft(ctx, m.guild.id, m.id).catch(fail));
  client.once(Events.ClientReady, () => {
    void refresh().catch(fail);
    setInterval(() => void refresh().catch(fail), MINUTE / 2).unref();
    setInterval(() => {
      for (const [key, until] of rested) if (until <= Date.now()) rested.delete(key);
      for (const g of client.guilds.cache.values()) if (g.available) void sampleVoice(g).catch(fail);
    }, MINUTE).unref();
    const prune = () => void pruneLevels(ctx).catch(fail);
    prune();
    setInterval(prune, 24 * 60 * MINUTE).unref();
  });
}
