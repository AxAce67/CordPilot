import { t } from "../i18n";
import { readAutomation } from "../automation/config";
import { reviewJoin } from "../automation/schema";
import { admissions as a, dailyMembers as d, detections } from "@cordpilot/db";
import { and, eq, gt, gte, lt, desc, sql, count } from "drizzle-orm";
import { Routes, PermissionFlagsBits as P, type APIGuildMember } from "discord-api-types/v10";
import { AccessDenied, requireAdmin, loadAccess, type Actor, type Ctx } from "../access";
import { readCommunity, assignRole, canAssign, staffRoles } from "./community";
import { PlanContext } from "../plan/context";
import { fetchAccessSnapshot, type AccessSnapshot } from "../snapshot";
import { has } from "../permissions";
import { intentStatus } from "../security/intents";
import { readPolicy } from "../security";
import { jstDay, jstMidnight } from "../util";
import { z } from "zod";
import type { Plan } from "../plan/types";

type Gate = NonNullable<NonNullable<Awaited<ReturnType<typeof readCommunity>>>["verification"]>;
type Row = typeof a.$inferSelect;
const day = 86400000;

const active = (guild: string) => and(eq(a.guild, guild), gt(a.raidUntil, new Date()));
const rank = ["button", "web", "manual"];
export function admissionMode(v: Gate, age: number, raid: boolean) {
  const modes = [v.mode];
  if (raid && v.raidMinutes) modes.push(v.raidMode);
  if (v.youngHours && age < v.youngHours * 3600000) modes.push(v.youngMode);
  return modes.sort((l, r) => rank.indexOf(r) - rank.indexOf(l))[0]!;
}
export async function census(ctx: Ctx, guild: string, size: number, event?: "welcome" | "leave") {
  const joins = Number(event === "welcome"),
    leaves = Number(event === "leave");
  await ctx.db
    .insert(d)
    .values({ guild, day: jstDay(Date.now()), size, joins, leaves })
    .onConflictDoUpdate({
      target: [d.guild, d.day],
      set: { size, joins: sql`${d.joins} + ${joins}`, leaves: sql`${d.leaves} + ${leaves}` },
    });
}
export async function enroll(
  ctx: Ctx,
  guild: string,
  user: string,
  joined: Date,
  created: number,
  v: Gate,
  raid: boolean,
) {
  const now = Date.now();
  const elevated = raid || !!(await ctx.db.query.admissions.findFirst({ where: active(guild) }));
  const age = joined.getTime() - created;
  const mode = reviewJoin(await readAutomation(ctx, guild), age) ? "manual" : admissionMode(v, age, elevated);
  const [row] = await ctx.db
    .insert(a)
    .values({
      guild,
      user,
      joined,
      mode,
      verifiedRole: v.verified,
      pendingRole: v.pending,
      onExpiry: v.expiry,
      status: v.pending ? "enrolling" : "pending",
      expires: new Date(joined.getTime() + v.minutes * 60000),
      raidUntil: raid && v.raidMinutes ? new Date(now + v.raidMinutes * 60000) : null,
    })
    .onConflictDoNothing()
    .returning();
  if (row && v.pending) {
    try {
      await assignRole(ctx, guild, user, v.pending);
    } catch (error) {
      await transition(ctx, row, "review");
      throw error;
    }
    await transition(ctx, row, "pending");
  }
}
export async function expireAdmissions(ctx: Ctx) {
  const now = Date.now();
  await ctx.db
    .update(a)
    .set({ status: "review" })
    .where(and(sql`${a.status} in ('enrolling','granting')`, lt(a.updated, new Date(now - 300000))));
  await ctx.db
    .update(a)
    .set({ status: sql`case when ${a.onExpiry} = 'review' then 'review' else 'expired' end` })
    .where(and(eq(a.status, "pending"), lt(a.expires, new Date(now))));
  await ctx.db.delete(a).where(lt(a.expires, new Date(now - 30 * day)));
  await ctx.db.delete(d).where(lt(d.day, jstDay(now - 180 * day)));
}
async function current(ctx: Ctx, guild: string, user: string) {
  const [config, member] = await Promise.all([
    readCommunity(ctx, guild),
    ctx.rest.get(Routes.guildMember(guild, user)) as Promise<APIGuildMember>,
  ]);
  const v = config?.verification;
  if (!v || !member.joined_at || member.user.bot || member.pending) throw new AccessDenied("Not eligible");
  const row = await ctx.db.query.admissions.findFirst({
    where: and(eq(a.guild, guild), eq(a.user, user), eq(a.joined, new Date(member.joined_at))),
  });
  if (!row || row.verifiedRole !== v.verified || row.pendingRole !== (v.pending ?? null))
    throw new AccessDenied("No matching admission");
  return { v, row };
}
async function transition(ctx: Ctx, row: Row, status: string, reviewer?: string) {
  const [updated] = await ctx.db
    .update(a)
    .set({ status, reviewer, updated: new Date() })
    .where(
      and(eq(a.id, row.id), eq(a.status, row.status), row.status === "pending" ? gt(a.expires, new Date()) : undefined),
    )
    .returning();
  if (!updated) throw new AccessDenied("Expired or already handled");
  return updated;
}
async function grant(ctx: Ctx, row: Row, v: Gate, reviewer?: string) {
  const claim = await transition(ctx, row, "granting", reviewer);
  try {
    if (v.pending) {
      const snap = await fetchAccessSnapshot(ctx.rest, row.guild);
      if (!canAssign(new PlanContext(snap), v.pending) || (await staffRoles(ctx, row.guild)).has(v.pending))
        throw new AccessDenied("Role unavailable");
      await ctx.rest.delete(Routes.guildMemberRole(row.guild, row.user, v.pending));
    }
    await assignRole(ctx, row.guild, row.user, v.verified);
  } catch (e) {
    await transition(ctx, claim, "review");
    throw e;
  }
  await transition(ctx, claim, "verified", reviewer);
  return "verified";
}
export async function pressGate(ctx: Ctx, guild: string, user: string, channel: string, message: string) {
  const { row, v } = await current(ctx, guild, user);
  if (
    v.channelId !== channel ||
    v.messageId !== message ||
    row.status !== "pending" ||
    row.expires.getTime() <= Date.now()
  )
    throw new AccessDenied();
  if (row.mode === "manual") {
    await transition(ctx, row, "review");
    return "review";
  }
  if (row.mode === "web") return row.id;
  return grant(ctx, row, v);
}
export async function verifyWeb(ctx: Ctx, guild: string, user: string, id: string) {
  const { row, v } = await current(ctx, guild, user);
  if (row.id !== id || row.mode !== "web" || row.status !== "pending") throw new AccessDenied();
  return grant(ctx, row, v);
}
export async function reviews(ctx: Ctx, actor: Actor, guild: string) {
  requireAdmin(await loadAccess(ctx, actor, guild));
  return ctx.db
    .select({ id: a.id, user: a.user, joined: a.joined })
    .from(a)
    .where(and(eq(a.guild, guild), eq(a.status, "review")))
    .orderBy(a.joined)
    .limit(100);
}
async function reviewRow(ctx: Ctx, guild: string, id: string, reviewer: string | null) {
  if (!reviewer) throw new AccessDenied(t("Use the remote connection, so that who decided can be recorded"));
  const row = await ctx.db.query.admissions.findFirst({
    where: and(eq(a.guild, guild), eq(a.id, id), eq(a.status, "review")),
  });
  if (!row || row.user === reviewer) throw new AccessDenied(t("The member waiting for review was not found"));
  return { row, reviewer };
}
export async function settleReview(ctx: Ctx, guild: string, by: string | null, id: string, approve: boolean) {
  const { row, reviewer } = await reviewRow(ctx, guild, id, by);
  if (!approve) {
    await transition(ctx, row, "denied", reviewer);
    return;
  }
  const now = await current(ctx, guild, row.user);
  if (now.row.id !== id) throw new AccessDenied();
  await grant(ctx, row, now.v, reviewer);
}
export async function decideMember(ctx: Ctx, actor: Actor, guild: string, id: string, approve: boolean) {
  requireAdmin(await loadAccess(ctx, actor, guild));
  await settleReview(ctx, guild, actor.userId, id, approve);
}
export async function reviewPlan(ctx: Ctx, actor: Actor, snap: AccessSnapshot, raw: unknown) {
  requireAdmin(snap);
  const input = z.object({ id: z.string().min(1), approve: z.boolean() }).parse(raw);
  const { row } = await reviewRow(ctx, snap.guild.id, input.id, actor.userId);
  const plan: Plan = {
    guildId: snap.guild.id,
    issues: [],
    steps: [{ op: "review_member", id: row.id, user: row.user, approve: input.approve }],
  };
  return { plan, input, before: {} };
}
export async function insights(ctx: Ctx, snap: AccessSnapshot) {
  const guild = snap.guild.id,
    from = jstMidnight(Date.now() - 6 * day);
  const [days, [events], [stats], alarm, config, intents, policy] = await Promise.all([
    ctx.db
      .select()
      .from(d)
      .where(and(eq(d.guild, guild), gte(d.day, jstDay(+from))))
      .orderBy(d.day),
    ctx.db
      .select({ total: count() })
      .from(detections)
      .where(and(eq(detections.guildId, guild), gte(detections.createdAt, from))),
    ctx.db
      .select({ total: count(), verified: sql<number>`count(*) filter(where ${a.status}='verified')::int` })
      .from(a)
      .where(and(eq(a.guild, guild), gte(a.joined, from))),
    ctx.db.query.admissions.findFirst({ where: active(guild), orderBy: desc(a.raidUntil) }),
    readCommunity(ctx, guild),
    intentStatus(ctx.rest).catch(() => null),
    readPolicy(ctx, guild),
  ]);
  const issues: string[] = [];
  const v = config?.verification;
  if (!intents?.members) issues.push("Server Members Intent");
  if (config) {
    const plan = new PlanContext(snap);
    const ids = [v?.verified, v?.pending, config.joinRole, ...(config.panels[0]?.roleIds ?? [])].filter(
      (r): r is string => !!r,
    );
    if (ids.length && !has(BigInt(snap.bot.permissions), P.ManageRoles)) issues.push("Manage Roles");
    for (const id of ids) if (!canAssign(plan, id)) issues.push("Role " + id);
    for (const item of [v, config.welcome, config.leave, config.panels[0]])
      if (item && !snap.channels.some((c) => c.id === item.channelId)) issues.push("#" + item.channelId);
    if (v?.raidMinutes && policy.raid === "off") issues.push("Raid detection");
  }
  return {
    days,
    events: events?.total ?? 0,
    total: stats?.total ?? 0,
    verified: stats?.verified ?? 0,
    until: v?.raidMinutes ? alarm?.raidUntil : null,
    issues,
  };
}
