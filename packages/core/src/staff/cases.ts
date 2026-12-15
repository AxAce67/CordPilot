import { t } from "../i18n";
import { describeChanges } from "../plan/describe";
import { guilds, cases, tickets, detections, operations } from "@cordpilot/db";
import { and, desc, eq, sql, isNull, gt, or } from "drizzle-orm";
import { createHash } from "node:crypto";
import { PermissionFlagsBits as P, Routes, type APIGuildMember } from "discord-api-types/v10";
import { AccessDenied, requireAdmin, loadAccess, type Ctx, type Actor } from "../access";
import { channelPermissions } from "../effective";
import { has } from "../permissions";
import { IntentRequired } from "../members-bulk";
import { stableStringify } from "../util";
import { buildMemberPlan, type Plan, type Step } from "../plan";
import { PlanContext } from "../plan/context";
import type { Snapshot } from "../snapshot";

import { staffChange, type Settings, type CaseStep } from "./schema";
import { staffSettings } from "./activity";

const memberRows = (guild: string, user: string) => and(eq(cases.guildId, guild), eq(cases.userId, user));
const active = () => and(isNull(cases.revokedAt), or(isNull(cases.expiresAt), gt(cases.expiresAt, new Date())));
async function score(ctx: { db: Pick<Ctx["db"], "select"> }, guild: string, user: string) {
  const [row] = await ctx.db
    .select({ total: sql<number>`coalesce(sum(${cases.points}),0)::int` })
    .from(cases)
    .where(and(memberRows(guild, user), active()));
  return row?.total ?? 0;
}
export function crossed(config: Settings, old: number, total: number) {
  if (!config.automatic) return [];
  return config.thresholds.filter((t) => old < t.points && t.points <= total).sort((a, b) => b.points - a.points);
}
function settingsPlan(snap: Snapshot, current: Settings, config: Settings): Plan {
  const check = new PlanContext(snap);
  for (const r of config.logs) {
    if (!r.channel) continue;
    const c = snap.channels.find((c) => c.id === r.channel && c.type === 0);
    if (!c) {
      check.error(t("Check the log channel"));
      continue;
    }
    const bits = channelPermissions(snap, { userId: snap.bot.userId, roleIds: snap.bot.roleIds ?? [] }, c);
    if (!has(bits, P.ViewChannel | P.SendMessages | P.EmbedLinks))
      check.error(t("The bot can't post in #{channel}", { channel: c.name }));
    if (
      !c.overwrites.some((o) => o.id === snap.guild.id && has(BigInt(o.deny), P.ViewChannel)) ||
      has(channelPermissions(snap, { roleIds: [] }, c), P.ViewChannel)
    )
      check.error(t("Choose a private log channel instead of #{channel}", { channel: c.name }));
  }
  const summary = describeChanges("staff", current, config, snap);
  return {
    guildId: snap.guild.id,
    issues: check.issues,
    steps: summary.length
      ? [
          {
            op: "set_module_config",
            module: "staff",
            config: { ...config, enabled: config.automatic || !!config.logs.length },
            summary,
          },
        ]
      : [],
  };
}
export async function staffPlan(ctx: Ctx, actor: Actor, snap: Snapshot, raw: unknown) {
  requireAdmin(snap);
  const input = staffChange.parse(raw);
  const guildId = snap.guild.id;
  const current = await staffSettings(ctx, guildId);
  if (input.action === "settings") {
    if (stableStringify(input.previous) !== stableStringify(current))
      throw new AccessDenied(t("The settings were updated"));
    return {
      plan: settingsPlan(snap, current, input.config),
      input,
      before: { action: "settings", config: current, previous: input.config },
    };
  }
  if (!actor.userId) throw new AccessDenied();
  const check = new PlanContext(snap);
  const points = await score(ctx, guildId, input.user);
  let total = points,
    days = 0,
    dm = false,
    review = false;
  let effects: Step[] = [];
  if (input.action === "revoke") {
    const row = await ctx.db.query.cases.findFirst({
      where: and(memberRows(guildId, input.user), eq(cases.id, input.caseId), active()),
    });
    if (!row) throw new AccessDenied(t("There is no valid record"));
    total -= row.points;
  } else {
    const m = (await ctx.rest.get(Routes.guildMember(guildId, input.user))) as APIGuildMember;
    if (input.action === "warn") {
      if (m.user?.bot || input.user === actor.userId || check.whoCannotModerate(input.user, m.roles))
        check.error(t("This member can't be warned"));
      total += input.points;
      days = input.days ?? current.expiry;
      const thresholds = crossed(current, points, total);
      dm = input.dm || thresholds.some((t) => t.action === "dm");
      review = thresholds.some((t) => t.action === "review");
      const timeout = thresholds.find((t) => t.action === "timeout");
      if (
        timeout &&
        Date.parse(m.communication_disabled_until ?? "1970-01-01") < Date.now() + timeout.minutes * 60000
      ) {
        const target = {
          userId: input.user,
          username: m.user.username,
          member: { roles: m.roles, nick: m.nick ?? null, timedOutUntil: m.communication_disabled_until ?? null },
          banned: false,
        };
        const p = buildMemberPlan(
          snap,
          new Map([[input.user, target]]),
          [{ action: "timeout", user: input.user, minutes: timeout.minutes, reason: "CordPilot points " + total }],
          new Map(),
        );
        effects = p.steps;
        check.issues.push(...p.issues);
      }
    }
  }
  const version = createHash("sha256").update(stableStringify(current)).digest("hex");
  const step: CaseStep = { op: "staff_case", entry: input, total, days, dm, review, version };
  return { plan: { guildId, steps: [step, ...effects], issues: check.issues }, input, before: {} };
}
export async function saveCase(ctx: Ctx, guildId: string, actorId: string, id: string, s: CaseStep) {
  const { entry } = s;
  await ctx.db.transaction(async (db) => {
    await db.execute(sql`select pg_advisory_xact_lock(hashtext(${guildId}),hashtext(${entry.user}))`);
    if (entry.action === "warn" && (await score({ db }, guildId, entry.user)) + entry.points !== s.total)
      throw new AccessDenied(t("The points changed"));
    if (entry.action === "revoke") {
      const [row] = await db
        .update(cases)
        .set({ revokedAt: new Date(), revokedBy: actorId })
        .where(and(memberRows(guildId, entry.user), eq(cases.id, entry.caseId), active()))
        .returning();
      if (!row) throw new AccessDenied(t("The record is not valid"));
      return;
    }
    await db.insert(guilds).values({ id: guildId, name: guildId }).onConflictDoNothing();
    await db.insert(cases).values({
      guildId,
      id,
      userId: entry.user,
      actorId,
      kind: entry.action,
      reason: entry.reason,
      points: entry.action === "warn" ? entry.points : 0,
      expiresAt: s.days ? new Date(Date.now() + s.days * 86400000) : null,
      outcome: s.review ? "review" : "recorded",
    });
  });
}
const cdn = "https://cdn.discordapp.com";
function avatar(guild: string, m: APIGuildMember) {
  if (m.avatar) return `${cdn}/guilds/${guild}/users/${m.user.id}/avatars/${m.avatar}.webp?size=64`;
  if (m.user.avatar) return `${cdn}/avatars/${m.user.id}/${m.user.avatar}.webp?size=64`;
  return `${cdn}/embed/avatars/${Number((BigInt(m.user.id) >> 22n) % 6n)}.png`;
}
function directoryRow(guild: string, m: APIGuildMember) {
  return {
    id: m.user.id,
    username: m.user.username,
    name: m.nick ?? m.user.global_name ?? m.user.username,
    avatar: avatar(guild, m),
    bot: m.user.bot ?? false,
    roles: m.roles,
    joined: m.joined_at,
    until: m.communication_disabled_until ?? null,
  };
}
export async function memberDirectory(ctx: Ctx, actor: Actor, guild: string, opts: { q?: string; after?: string }) {
  requireAdmin(await loadAccess(ctx, actor, guild));
  const page = 100;
  const members = (await (opts.q
    ? ctx.rest.get(Routes.guildMembersSearch(guild), {
        query: new URLSearchParams({ query: opts.q, limit: String(page) }),
      })
    : ctx.rest
        .get(Routes.guildMembers(guild), {
          query: new URLSearchParams({ limit: String(page), after: opts.after ?? "0" }),
        })
        .catch((e) => {
          if (e.code === 50001) throw new IntentRequired("intent");
          throw e;
        }))) as APIGuildMember[];
  return {
    members: members.map((m) => directoryRow(guild, m)),
    next: !opts.q && members.length === page ? members.at(-1)!.user.id : null,
  };
}
export async function memberProfile(ctx: Ctx, actor: Actor, guild: string, user: string) {
  requireAdmin(await loadAccess(ctx, actor, guild));
  const [member, records, total, alerts, opened, actions] = await Promise.all([
    ctx.rest.get(Routes.guildMember(guild, user)).catch((e) => {
      if (e.code === 10007) return null;
      throw e;
    }) as Promise<APIGuildMember | null>,
    ctx.db.select().from(cases).where(memberRows(guild, user)).orderBy(desc(cases.createdAt)).limit(100),
    score(ctx, guild, user),
    ctx.db
      .select()
      .from(detections)
      .where(and(eq(detections.guildId, guild), eq(detections.userId, user)))
      .orderBy(desc(detections.createdAt))
      .limit(50),
    ctx.db
      .select({ number: tickets.number, type: tickets.typeKey, status: tickets.status, at: tickets.createdAt })
      .from(tickets)
      .where(and(eq(tickets.guildId, guild), eq(tickets.openerId, user)))
      .orderBy(desc(tickets.createdAt))
      .limit(50),
    ctx.db
      .select({ at: operations.createdAt, actor: operations.actorUserId, plan: operations.plan })
      .from(operations)
      .where(
        and(
          eq(operations.guildId, guild),
          eq(operations.status, "applied"),
          sql`exists(select 1 from jsonb_array_elements(${operations.plan}->'steps') s where s->>'userId'=${user})`,
        ),
      )
      .orderBy(desc(operations.createdAt))
      .limit(50),
  ]);
  const history = actions.flatMap((a) =>
    (a.plan as Plan).steps.flatMap((s) =>
      "userId" in s && s.userId === user
        ? [
            {
              at: a.at,
              actor: a.actor,
              action: s.op,
              role: "role" in s ? s.role : undefined,
              reason: "reason" in s ? s.reason : undefined,
              minutes: s.op === "update_member" ? s.timeoutMinutes : undefined,
            },
          ]
        : [],
    ),
  );
  return {
    member: member
      ? {
          name: member.user.username,
          nick: member.nick ?? member.user.global_name,
          avatar: avatar(guild, member),
          joined: member.joined_at,
          roles: member.roles,
          until: member.communication_disabled_until,
        }
      : null,
    created: new Date(Number(BigInt(user) >> 22n) + 1420070400000),
    records,
    total,
    alerts,
    opened,
    history,
  };
}
