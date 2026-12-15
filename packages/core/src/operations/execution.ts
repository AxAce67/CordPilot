import { saveAutomation } from "../automation/config";
import { saveCase } from "../staff/cases";
import { logActivity } from "../staff/activity";
import { applyLock } from "../security/lock";
import { operations } from "@cordpilot/db";
import { and, eq } from "drizzle-orm";
import { AccessDenied, loadSnapshot, type Actor, type Ctx } from "../access";
import { applyPlan } from "../apply";
import { inBackground } from "../background";
import {
  lockGuild,
  approverOf,
  markAwaiting,
  needsApproval,
  readApprovalMode,
  sendApprovalRequest,
  storeApprovalMode,
} from "../approval";
import { formatPlan } from "../format";
import { publish } from "../messages/deliver";
import { assign } from "../modules/assignment";
import { settleReview } from "../modules/admissions";
import { saveModuleConfig } from "../modules/store";
import { hasErrors, type Plan } from "../plan";
import { redactSecrets, safeFailure, stableStringify } from "../util";
import { failStaleApplies, ownedOperation, type Operation, type OperationRef } from "./history";
import { planners } from "./planning";

const HEARTBEAT_MS = 30_000;
type StartOutcome =
  | { status: "started"; total: number; preview: string }
  | { status: "awaiting_approval"; expiresAt: string; preview: string }
  | { status: "rejected"; reason: string; preview?: string };

export async function discardOperation(ctx: Ctx, actor: Actor, ref: OperationRef) {
  const op = await ownedOperation(ctx, actor, ref);
  if (op.status !== "planned") throw new AccessDenied("適用前の変更案だけ破棄できます");
  await ctx.db
    .update(operations)
    .set({ status: "discarded" })
    .where(and(eq(operations.id, op.id), eq(operations.status, "planned")));
}

export async function startApply(ctx: Ctx, actor: Actor, ref: OperationRef): Promise<StartOutcome> {
  const op = await ownedOperation(ctx, actor, ref);
  if (op.status === "awaiting_approval")
    return { status: "rejected", reason: "DMで承認待ちです。Discordで承認してください" };
  if (op.status !== "planned")
    return { status: "rejected", reason: `この操作は適用できる状態ではありません (status: ${op.status})` };
  return execute(ctx, actor, op);
}

async function execute(ctx: Ctx, actor: Actor, op: Operation): Promise<StartOutcome> {
  const result = await ctx.db.transaction(async (db) => {
    const scoped = { ...ctx, db };
    if (!(await lockGuild(scoped, op.guildId)))
      return { status: "rejected" as const, reason: "このサーバーで別の操作を確認中です。再実行してください" };
    const current = await ownedOperation(scoped, actor, op.id);
    if (current.status !== op.status)
      return { status: "rejected" as const, reason: "この操作はすでに処理されています" };
    return prepare(scoped, actor, current);
  });
  if (result.status !== "started") return result;
  const { plan, ...outcome } = result;
  if (op.kind !== "approval_mode") runPlan(ctx, actor, op, plan);
  return outcome;
}

async function prepare(
  ctx: Ctx,
  actor: Actor,
  op: Operation,
): Promise<
  Exclude<StartOutcome, { status: "started" }> | { status: "started"; total: number; preview: string; plan: Plan }
> {
  await failStaleApplies(ctx, op.guildId);
  const busy = await ctx.db.query.operations.findFirst({
    columns: { id: true },
    where: and(eq(operations.guildId, op.guildId), eq(operations.status, "applying")),
  });
  if (busy)
    return { status: "rejected", reason: "このサーバーでは別の操作を適用中です。終わってから再実行してください" };

  const snap = await loadSnapshot(ctx, actor, op.guildId);
  const built = await planners[op.kind]!.build(ctx, actor, snap, op.input);
  const fresh = built.plan;
  const preview = redactSecrets(formatPlan(fresh, snap, { compact: true }));
  // jsonb reorders object keys, so compare key-order-independently.
  if (stableStringify(fresh.steps) !== stableStringify((op.plan as Plan).steps)) {
    await ctx.db
      .update(operations)
      .set({ status: "superseded" })
      .where(and(eq(operations.id, op.id), eq(operations.status, op.status)));
    return {
      status: "rejected",
      reason: "プレビュー後にサーバーの状態が変わったため中止しました。もう一度planしてください",
      preview,
    };
  }
  if (hasErrors(fresh)) return { status: "rejected", reason: "エラーがあるため適用できません", preview };

  const mode = await readApprovalMode(ctx, actor, op.guildId);
  if (mode === "readonly" && actor.source === "mcp" && op.kind !== "approval_mode")
    return { status: "rejected", reason: "承認モードが「読み取りのみ」のため、AIからは反映できません", preview };
  // Approval guards AI requests; a person clicking in the dashboard has already reviewed the preview.
  const gated = actor.source === "mcp" || op.kind === "approval_mode";
  if (op.status === "planned" && gated && needsApproval(fresh, mode, snap))
    return requestApproval(ctx, actor, op.id, snap.guild.name, preview);
  if (op.status === "awaiting_approval" && (!op.approval || !(Date.parse(op.approval.expiresAt) > Date.now())))
    return { status: "rejected", reason: "承認の期限が切れました" };

  const claimed = await ctx.db
    .update(operations)
    .set({ status: "applying", before: built.before, result: { ok: true, results: [] }, updatedAt: new Date() })
    .where(and(eq(operations.id, op.id), eq(operations.status, op.status)))
    .returning({ id: operations.id });
  if (!claimed.length) return { status: "rejected", reason: "この操作はすでに適用が始まっています" };

  if (op.kind === "approval_mode") {
    const step = fresh.steps[0];
    if (step?.op !== "set_approval_mode") throw new AccessDenied("承認モードの変更がありません");
    await storeApprovalMode(ctx, actor, op.guildId, step.mode);
    await ctx.db
      .update(operations)
      .set({ status: "applied", appliedAt: new Date(), result: { ok: true, results: [{ index: 0, ok: true }] } })
      .where(eq(operations.id, op.id));
  }
  return { status: "started", plan: fresh, total: fresh.steps.length, preview };
}

async function requestApproval(
  ctx: Ctx,
  actor: Actor,
  operationId: string,
  guildName: string,
  preview: string,
): Promise<Exclude<StartOutcome, { status: "started" }>> {
  const approverId = approverOf(actor);
  if (!approverId)
    return {
      status: "rejected",
      reason:
        "承認者が設定されていません。ローカル版では .env の APPROVER_USER_ID に自分のDiscordユーザーIDを設定してください",
      preview,
    };
  const approval = await sendApprovalRequest(ctx, { operationId, approverId, guildName, preview }).catch(() => null);
  if (!approval)
    return {
      status: "rejected",
      reason: "承認用のDMを送れませんでした。Botと共通のサーバーのメンバーからDMを受け取れる設定か確認してください",
      preview,
    };
  if (!(await markAwaiting(ctx, operationId, approval)))
    return { status: "rejected", reason: "この操作はすでに処理されています" };
  return { status: "awaiting_approval", expiresAt: approval.expiresAt, preview };
}

function runPlan(ctx: Ctx, actor: Actor, op: Operation, fresh: Plan) {
  const touch = (set: Partial<typeof operations.$inferInsert> = {}) =>
    ctx.db
      .update(operations)
      .set({ ...set, updatedAt: new Date() })
      .where(and(eq(operations.id, op.id), eq(operations.status, "applying")));
  const heartbeat = setInterval(() => void touch().catch(() => {}), HEARTBEAT_MS);
  const work = applyPlan(ctx.rest, fresh, {
    reason: `CordPilot operation ${op.id}`,
    notifyUserId: actor.userId,
    lockdown: (step) => applyLock(ctx, op.guildId, step),
    publish: () => publish(ctx, op),
    saveCase: async (step) => {
      if (!actor.userId) throw new AccessDenied();
      await saveCase(ctx, op.guildId, actor.userId, op.id, step);
      if (step.entry.action !== "note")
        await logActivity(ctx, {
          guildId: op.guildId,
          actorId: actor.userId,
          userId: step.entry.user,
          category: "moderation",
          event: step.entry.action,
          detail: step.total + " pts" + (step.review ? " · BAN review" : ""),
        }).catch(() => console.error("moderation log failed"));
    },
    assignTicket: (step) => assign(ctx.db, op.guildId, step),
    reviewMember: (step) => settleReview(ctx, op.guildId, actor.userId, step.id, step.approve),
    writeModuleConfig: (module, config) =>
      module === "automation"
        ? saveAutomation(ctx, op.guildId, config)
        : saveModuleConfig(ctx, op.guildId, module, config),
    onProgress: (results) => touch({ result: { ok: true, results } }).then(() => {}),
  })
    .then((result) => {
      return touch({
        status: result.ok ? "applied" : "failed",
        result,
        error: result.error ?? result.results.find((r) => !r.ok)?.error ?? null,
        appliedAt: new Date(),
      });
    })
    .catch((e: unknown) => touch({ status: "failed", error: safeFailure(e) }))
    .finally(() => clearInterval(heartbeat))
    .catch(() => console.error("操作結果を保存できませんでした", op.id));
  inBackground(work);
}

type DecisionSource =
  | { via: "dashboard"; actor: Actor; guildId: string }
  | { via: "dm"; userId: string; channelId: string; messageId: string };

export async function decideApproval(ctx: Ctx, operationId: string, source: DecisionSource, approve: boolean) {
  const op =
    source.via === "dashboard"
      ? await ownedOperation(ctx, source.actor, { id: operationId, guildId: source.guildId })
      : await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) });
  if (!op || op.status !== "awaiting_approval" || !op.approval)
    return { ok: false as const, message: "この承認リクエストはすでに処理済みです" };

  const actor: Actor = { userId: op.actorUserId, source: op.source };
  if (source.via === "dm") {
    if (
      op.approval.approverId !== source.userId ||
      op.approval.channelId !== source.channelId ||
      op.approval.messageId !== source.messageId
    )
      return { ok: false as const, forbidden: true, message: "承認先のDMを確認してください" };
  } else {
    if (source.actor.source !== "dashboard" || source.actor.userId !== op.approval.approverId)
      throw new AccessDenied("承認できるのは依頼したユーザーだけです");
    if (approve && op.kind === "approval_mode")
      throw new AccessDenied("承認モードの変更はDiscordのDMで承認してください");
  }
  const expired = !(Date.parse(op.approval.expiresAt) > Date.now());
  if (!approve || expired) await loadSnapshot(ctx, actor, op.guildId);
  const settle = (status: "declined" | "superseded", error: string) =>
    ctx.db
      .update(operations)
      .set({ status, error, updatedAt: new Date() })
      .where(and(eq(operations.id, op.id), eq(operations.status, "awaiting_approval")));
  if (expired) {
    await settle("superseded", "承認の期限が切れました");
    return { ok: false as const, message: "承認の期限が切れました。もう一度AIに依頼してください" };
  }
  if (!approve) {
    const rows = await settle("declined", "却下されました").returning({ id: operations.id });
    if (!rows.length) return { ok: false as const, message: "この承認リクエストはすでに処理済みです" };
    return { ok: true as const, status: "declined" as const, message: "却下しました" };
  }
  const started = await execute(ctx, actor, op);
  if (started.status !== "started")
    return {
      ok: false as const,
      retryable: true,
      message: started.status === "rejected" ? started.reason : "適用を開始できませんでした",
    };
  return {
    ok: true as const,
    status: "started" as const,
    message: `承認しました。${started.total}件を適用しています…`,
    actor,
  };
}
