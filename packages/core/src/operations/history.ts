import { t } from "../i18n";
import { redactSecrets } from "../util";
import { insights } from "../modules/admissions";
import { moduleConfigs, operations, tickets } from "@cordpilot/db";
import { sql, and, count, desc, eq, lt } from "drizzle-orm";
import { AccessDenied, requireAdmin, loadAccess, readAccess, type Actor, type Ctx } from "../access";
import type { ApplyResult } from "../apply";
import { readApprovalMode } from "../approval";
import type { Plan } from "../plan";

export type OperationRef = string | { id: string; guildId: string };
export type Operation = typeof operations.$inferSelect;

function ownedBy(actor: Actor, ref: OperationRef) {
  const id = typeof ref === "string" ? ref : ref.id;
  return and(
    eq(operations.id, id),
    typeof ref === "string" ? undefined : eq(operations.guildId, ref.guildId),
    actor.userId ? eq(operations.actorUserId, actor.userId) : sql`${operations.actorUserId} is null`,
  );
}

export async function ownedOperation(ctx: Ctx, actor: Actor, ref: OperationRef) {
  const op = await ctx.db.query.operations.findFirst({ where: ownedBy(actor, ref) });
  if (!op || op.actorUserId !== actor.userId || (typeof ref !== "string" && ref.guildId !== op.guildId))
    throw new AccessDenied(t("The operation was not found"));
  return op;
}

const STALE_MS = 3 * 60_000;

export async function failStaleApplies(ctx: Ctx, guildId: string) {
  await ctx.db
    .update(operations)
    .set({
      status: "failed",
      error: t("The process stopped while applying. Check the current state with get_server_structure"),
    })
    .where(
      and(
        eq(operations.guildId, guildId),
        eq(operations.status, "applying"),
        lt(operations.updatedAt, new Date(Date.now() - STALE_MS)),
      ),
    );
}

const PREVIEW_PAGE_LINES = 200;

export async function getOperation(ctx: Ctx, actor: Actor, ref: OperationRef, page = 1) {
  const op = await ownedOperation(ctx, actor, ref);
  return operationDetail(ctx, actor, op, page);
}

async function operationDetail(ctx: Ctx, actor: Actor, op: Operation, page = 1) {
  const snap = await loadAccess(ctx, actor, op.guildId);
  if (["automation", "staff", "security"].includes(op.kind)) requireAdmin(snap);
  let fresh = op;
  if (op.status === "applying" && Date.now() - op.updatedAt.getTime() > STALE_MS) {
    await failStaleApplies(ctx, op.guildId);
    fresh = await ownedOperation(ctx, actor, op.id);
  }
  const result = fresh.result as ApplyResult | null;
  const preview = pageOf(redactSecrets(fresh.preview ?? ""), page);
  return {
    id: fresh.id,
    kind: fresh.kind,
    ...(fresh.kind === "publication" && actor.source === "dashboard" ? { publication: fresh.input } : {}),
    status: fresh.status,
    progress: { done: result?.results.filter((r) => r.ok).length ?? 0, total: (fresh.plan as Plan).steps.length },
    outputs: result?.results.flatMap((r) => (r.output ? [redactSecrets(r.output)] : [])) ?? [],
    error: fresh.error && redactSecrets(fresh.error),
    ...preview,
    revertOf: fresh.revertOf,
    approvalExpiresAt: fresh.approval?.expiresAt ?? null,
    createdAt: fresh.createdAt,
    appliedAt: fresh.appliedAt,
  };
}

function pageOf(text: string, page: number) {
  const lines = text.split("\n");
  const pages = Math.max(1, Math.ceil(lines.length / PREVIEW_PAGE_LINES));
  const body = lines.slice((page - 1) * PREVIEW_PAGE_LINES, page * PREVIEW_PAGE_LINES).join("\n");
  return {
    previewPages: pages,
    preview: pages === 1 ? body : t("{body}\n(page {page} of {pages}. Set page to read on)", { body, page, pages }),
  };
}

export async function waitForOperation(ctx: Ctx, actor: Actor, operationId: string, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  const where = ownedBy(actor, operationId);
  while (Date.now() < deadline) {
    const row = await ctx.db.query.operations.findFirst({ where, columns: { status: true, updatedAt: true } });
    if (row?.status !== "applying" || Date.now() - row.updatedAt.getTime() > STALE_MS) break;
    await new Promise((resolve) => setTimeout(resolve, Math.min(500, deadline - Date.now())));
  }
  return getOperation(ctx, actor, operationId);
}

export async function listOperations(ctx: Ctx, actor: Actor, guildId: string, limit = 20, offset = 0) {
  await loadAccess(ctx, actor, guildId);
  return historyRows(ctx, actor, guildId, limit, offset);
}

async function historyRows(ctx: Ctx, actor: Actor, guildId: string, limit: number, offset: number) {
  await failStaleApplies(ctx, guildId);
  const rows = await ctx.db
    .select({
      id: operations.id,
      kind: operations.kind,
      source: operations.source,
      actorUserId: operations.actorUserId,
      status: operations.status,
      error: operations.error,
      createdAt: operations.createdAt,
      appliedAt: operations.appliedAt,
    })
    .from(operations)
    .where(and(eq(operations.guildId, guildId), actor.userId ? eq(operations.actorUserId, actor.userId) : undefined))
    .orderBy(desc(operations.createdAt), desc(operations.id))
    .limit(limit)
    .offset(offset);
  return rows.map((row) => ({ ...row, error: row.error && redactSecrets(row.error) }));
}

function features(m: Record<string, Record<string, any> | undefined>) {
  const community = m.community ?? {};
  const security = m.security ?? {};
  const automation = m.automation ?? {};
  return {
    welcome: !!(community.welcome || community.leave || community.dm),
    roles: !!(community.joinRole || community.panels?.length),
    verification: !!community.verification,
    tickets: !!m.tickets?.types?.length,
    security: Object.entries(security).filter(
      ([k, v]) => typeof v === "string" && v !== "off" && !["trap", "log"].includes(k),
    ).length,
    logs: !!m.staff?.logs?.length,
    moderation: !!m.staff?.automatic,
    automation: !!(automation.workflowsOn || automation.commandsOn || automation.voiceOn),
    events: !!automation.events,
    levels: !!m.levels?.on,
    backups: !!automation.schedule && automation.schedule !== "off",
  };
}

export async function operationOverview(ctx: Ctx, actor: Actor, guildId: string, page: number, summary = true) {
  if (!actor.userId || actor.source !== "dashboard") throw new AccessDenied(t("Sign in first"));
  const limit = 20;
  const snap = await readAccess(ctx, actor, guildId);
  const [rows, mode, [open], stats, pending, modules] = await Promise.all([
    historyRows(ctx, actor, guildId, limit + 1, (page - 1) * limit),
    readApprovalMode(ctx, actor, guildId),
    ctx.db
      .select({ total: count() })
      .from(tickets)
      .where(and(eq(tickets.guildId, guildId), eq(tickets.status, "open"))),
    summary && page === 1 ? insights(ctx, snap).catch(() => null) : null,
    ctx.db
      .select({
        id: operations.id,
        kind: operations.kind,
        createdAt: operations.createdAt,
        source: operations.source,
        status: operations.status,
        approvalExpiresAt: sql<string>`${operations.approval}->>'expiresAt'`,
      })
      .from(operations)
      .where(
        and(
          eq(operations.guildId, guildId),
          eq(operations.actorUserId, actor.userId),
          eq(operations.status, "awaiting_approval"),
          sql`${operations.approval}->>'expiresAt' > ${new Date().toISOString()}`,
        ),
      )
      .orderBy(desc(operations.createdAt)),
    page === 1
      ? ctx.db
          .select({ module: moduleConfigs.module, config: moduleConfigs.config })
          .from(moduleConfigs)
          .where(eq(moduleConfigs.guildId, guildId))
      : [],
  ]);
  return {
    mode,
    features: features(Object.fromEntries(modules.map((m) => [m.module, m.config as Record<string, unknown>]))),
    insights: stats,
    server: {
      name: snap.guild.name,
      channels: snap.channels.filter((c) => c.type !== 4).length,
      roles: snap.roles.filter((r) => r.id !== guildId).length,
      openTickets: open?.total ?? 0,
    },
    history: rows.slice(0, limit),
    more: rows.length > limit,
    pending,
  };
}

export async function moderationLog(ctx: Ctx, actor: Actor, guildId: string) {
  await loadAccess(ctx, actor, guildId);
  if (!actor.userId) throw new AccessDenied();
  const rows = await ctx.db
    .select({ id: operations.id, createdAt: operations.createdAt, plan: operations.plan })
    .from(operations)
    .where(
      and(
        eq(operations.guildId, guildId),
        eq(operations.actorUserId, actor.userId),
        eq(operations.status, "applied"),
        sql`exists (
        select 1 from jsonb_array_elements(${operations.plan}->'steps') s
        where s ? 'timeoutMinutes' or s->>'op' in ('create_automod','update_automod','staff_case','ban_member','unban_member','kick_member')
        or (s->>'op'='send_message' and s->'body'->>'content' like '[Warning] <@%')
      )`,
      ),
    )
    .orderBy(desc(operations.createdAt))
    .limit(30);
  return rows.flatMap(({ id, createdAt, plan }) => {
    for (const s of (plan as Plan).steps) {
      if (s.op === "staff_case") return [{ id, createdAt, kind: s.entry.action, target: s.entry.user }];
      if (s.op === "ban_member" || s.op === "unban_member" || s.op === "kick_member")
        return [{ id, createdAt, kind: s.op, target: s.userId }];
      if (s.op === "update_member" && s.timeoutMinutes !== undefined)
        return [{ id, createdAt, kind: s.timeoutMinutes === null ? "remove_timeout" : "timeout", target: s.userId }];
      if (s.op === "create_automod" || s.op === "update_automod")
        return [{ id, createdAt, kind: "automod", target: s.name }];
      if (s.op === "send_message") {
        const target = String(s.body.content).match(/^\[Warning\] <@(\d+)>/)?.[1];
        if (target) return [{ id, createdAt, kind: "warning", target }];
      }
    }
    return [];
  });
}
