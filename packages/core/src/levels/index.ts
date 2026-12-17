import { guilds, memberLevels as m } from "@cordpilot/db";
import { PermissionFlagsBits as P, Routes, type APIGuildMember } from "discord-api-types/v10";
import { and, count, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { AccessDenied, readAccess, requireAdmin, type Actor, type Ctx } from "../access";
import { readAutomation } from "../automation/config";
import { channelPermissions } from "../effective";
import { currentLang, t, withLang, type Lang } from "../i18n";
import { canAssign, readCommunity, staffRoles } from "../modules/community";
import { getModuleConfig } from "../modules/store";
import { has } from "../permissions";
import { PlanContext } from "../plan/context";
import { describeChanges } from "../plan/describe";
import type { Plan, Step } from "../plan/types";
import type { Snapshot } from "../snapshot";
import { DAY_MS, stableStringify } from "../util";
import { initialLevels, levelOf, levelsChange, levelSettings, rewardRoles, xpFor, type LevelSettings } from "./schema";

const KEEP_LEFT_DAYS = 30;

export async function readLevels(ctx: Ctx, guild: string) {
  const saved = await getModuleConfig(ctx, guild, "levels");
  return saved ? levelSettings.strip().parse(saved) : initialLevels;
}

/** The bot's look for public messages; until it is set up, the language of whoever turned levels on. */
export async function levelsProfile(ctx: Ctx, guild: string) {
  const saved = (await getModuleConfig(ctx, guild, "levels")) as { lang?: Lang } | null;
  return withLang(saved?.lang ?? currentLang(), async () => (await readAutomation(ctx, guild)).profile);
}

export interface Award {
  user: string;
  name: string;
  xp: number;
}

/** Adds XP and returns the new totals. */
export async function awardXp(ctx: Ctx, guild: string, awards: Award[]) {
  if (!awards.length) return [];
  return ctx.db
    .insert(m)
    .values(awards.map((a) => ({ guild, ...a })))
    .onConflictDoUpdate({
      target: [m.guild, m.user],
      set: { xp: sql`${m.xp} + excluded.xp`, name: sql`excluded.name`, left: null },
    })
    .returning({ user: m.user, xp: m.xp });
}

const present = (guild: string) => and(eq(m.guild, guild), isNull(m.left));

export async function topMembers(ctx: Ctx, guild: string, limit: number) {
  const rows = await ctx.db
    .select({ user: m.user, name: m.name, xp: m.xp })
    .from(m)
    .where(and(present(guild), gt(m.xp, 0)))
    .orderBy(desc(m.xp), m.user)
    .limit(limit);
  return rows.map((r) => ({ ...r, level: levelOf(r.xp).level }));
}

export async function memberRank(ctx: Ctx, guild: string, user: string) {
  const mine = await ctx.db.query.memberLevels.findFirst({ where: and(present(guild), eq(m.user, user)) });
  if (!mine) return null;
  const [ahead] = await ctx.db
    .select({ n: count() })
    .from(m)
    .where(and(present(guild), gt(m.xp, mine.xp)));
  return { ...levelOf(mine.xp), xp: mine.xp, rank: (ahead?.n ?? 0) + 1 };
}

export async function memberLeft(ctx: Ctx, guild: string, user: string) {
  await ctx.db
    .update(m)
    .set({ left: new Date() })
    .where(and(eq(m.guild, guild), eq(m.user, user)));
}

export async function pruneLevels(ctx: Ctx) {
  await ctx.db.delete(m).where(lt(m.left, new Date(Date.now() - KEEP_LEFT_DAYS * DAY_MS)));
}

/** Gives and takes reward roles so that they match the level. Returns the roles given. */
export async function syncRewards(
  ctx: Ctx,
  guild: string,
  member: { id: string; roles: string[] },
  config: LevelSettings,
  level: number,
) {
  const { give, take } = rewardRoles(config, level);
  const missing = give.filter((role) => !member.roles.includes(role));
  const reason = `CordPilot level ${level}`;
  for (const role of missing) await ctx.rest.put(Routes.guildMemberRole(guild, member.id, role), { reason });
  for (const role of take.filter((r) => member.roles.includes(r)))
    await ctx.rest.delete(Routes.guildMemberRole(guild, member.id, role), { reason });
  return missing;
}

export async function levelsPage(ctx: Ctx, actor: Actor, guild: string) {
  await readAccess(ctx, actor, guild);
  const [config, members, [total]] = await Promise.all([
    readLevels(ctx, guild),
    topMembers(ctx, guild, 50),
    ctx.db
      .select({ n: count() })
      .from(m)
      .where(and(present(guild), gt(m.xp, 0))),
  ]);
  return { config, members, total: total?.n ?? 0 };
}

async function check(ctx: Ctx, snap: Snapshot, c: LevelSettings) {
  const plan = new PlanContext(snap);
  const roles = c.rewards.map((r) => r.role);
  if (new Set(roles).size !== roles.length) plan.error(t("A role is used for two levels"));
  if (roles.length) {
    plan.requirePermission(P.ManageRoles, "Manage Roles (ManageRoles)");
    const gate = (await readCommunity(ctx, snap.guild.id))?.verification;
    const reserved = new Set([...(await staffRoles(ctx, snap.guild.id)), gate?.verified, gate?.pending]);
    for (const role of roles)
      if (reserved.has(role) || !canAssign(plan, role))
        plan.error(t("This role can't be given automatically: {role}", { role }));
  }
  if (c.notice === "channel") {
    const channel = snap.channels.find((x) => x.id === c.channel && [0, 5].includes(x.type));
    const bot = { userId: snap.bot.userId, roleIds: snap.bot.roleIds ?? [] };
    if (!channel) plan.error(t("Choose a text channel"));
    else if (!has(channelPermissions(snap, bot, channel), P.ViewChannel | P.SendMessages))
      plan.error(t("The bot can't post in this channel"));
  }
  return plan.issues;
}

export async function levelsPlan(ctx: Ctx, _actor: Actor, snap: Snapshot, raw: unknown) {
  const input = levelsChange.parse(raw);
  const guildId = snap.guild.id;
  const plan: Plan = { guildId, steps: [], issues: [] };
  if ("reset" in input) {
    requireAdmin(snap);
    plan.steps.push({ op: "delete_levels" });
    return { plan, input, before: {} };
  }
  if ("user" in input) {
    const { user, level } = input;
    const member = (await ctx.rest.get(Routes.guildMember(guildId, user)).catch(() => null)) as APIGuildMember | null;
    if (!member || member.user.bot) throw new AccessDenied(t("The member {member} was not found", { member: user }));
    const from = (await memberRank(ctx, guildId, user))?.level ?? 0;
    const name = member.nick ?? member.user.global_name ?? member.user.username;
    if (level !== from) plan.steps.push({ op: "set_level", user, name, from, level });
    return { plan, input, before: { user, level: from } };
  }
  const { config, previous } = input;
  const current = await readLevels(ctx, guildId);
  if (stableStringify(previous) !== stableStringify(current))
    throw new AccessDenied(t("The settings were changed. Please reload"));
  plan.issues = await check(ctx, snap, config);
  const summary = describeChanges("levels", current, config, snap);
  if (summary.length)
    plan.steps.push({
      op: "set_module_config",
      module: "levels",
      config: { ...config, enabled: config.on, lang: currentLang() },
      summary,
    });
  return { plan, input, before: { config: current, previous: config } };
}

export async function setLevel(ctx: Ctx, guild: string, step: Extract<Step, { op: "set_level" }>) {
  const { user, name, level } = step;
  await ctx.db.insert(guilds).values({ id: guild, name: guild }).onConflictDoNothing();
  const xp = xpFor(level);
  await ctx.db
    .insert(m)
    .values({ guild, user, name, xp })
    .onConflictDoUpdate({ target: [m.guild, m.user], set: { xp, name, left: null } });
  const config = await readLevels(ctx, guild);
  if (!config.on) return;
  const { roles } = (await ctx.rest.get(Routes.guildMember(guild, user))) as APIGuildMember;
  await syncRewards(ctx, guild, { id: user, roles }, config, level);
}

export async function deleteLevels(ctx: Ctx, guild: string) {
  await ctx.db.delete(m).where(eq(m.guild, guild));
}
