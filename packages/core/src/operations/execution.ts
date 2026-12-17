import { currentLang, t, withLang } from "../i18n";
import { saveAutomation } from "../automation/config";
import { saveCase } from "../staff/cases";
import { logActivity } from "../staff/activity";
import { applyLock } from "../security/lock";
import { operations } from "@cordpilot/db";
import { and, eq } from "drizzle-orm";
import { AccessDenied, loadSnapshot, type Actor, type Ctx } from "../access";
import { applyPlan } from "../apply";
import { runFeature } from "../apply/features";
import { inBackground } from "../background";
import {
  lockGuild,
  approverOf,
  closeApproval,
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
import { safeFailure } from "../failure";
import { redactSecrets, stableStringify } from "../util";
import { failStaleApplies, ownedOperation, type Operation, type OperationRef } from "./history";
import { planners } from "./planning";

const HEARTBEAT_MS = 30_000;
type StartOutcome =
  | { status: "started"; total: number; preview: string }
  | { status: "awaiting_approval"; expiresAt: string; preview: string }
  | { status: "rejected"; reason: string; preview?: string };

export async function discardOperation(ctx: Ctx, actor: Actor, ref: OperationRef) {
  const op = await ownedOperation(ctx, actor, ref);
  if (op.status !== "planned") throw new AccessDenied(t("Only plans that were not applied can be discarded"));
  await ctx.db
    .update(operations)
    .set({ status: "discarded" })
    .where(and(eq(operations.id, op.id), eq(operations.status, "planned")));
}

export async function startApply(ctx: Ctx, actor: Actor, ref: OperationRef): Promise<StartOutcome> {
  const op = await ownedOperation(ctx, actor, ref);
  if (op.status === "awaiting_approval")
    return { status: "rejected", reason: t("Waiting for approval by DM. Approve it in Discord") };
  if (op.status !== "planned")
    return {
      status: "rejected",
      reason: t("This operation can't be applied now (status: {status})", { status: op.status }),
    };
  return execute(ctx, actor, op);
}

async function execute(ctx: Ctx, actor: Actor, op: Operation): Promise<StartOutcome> {
  const result = await ctx.db.transaction(async (db) => {
    const scoped = { ...ctx, db };
    if (!(await lockGuild(scoped, op.guildId)))
      return {
        status: "rejected" as const,
        reason: t("Another operation is being checked in this server. Please try again"),
      };
    const current = await ownedOperation(scoped, actor, op.id);
    if (current.status !== op.status)
      return { status: "rejected" as const, reason: t("This operation was already handled") };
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
    return {
      status: "rejected",
      reason: t("Another operation is being applied in this server. Try again when it is done"),
    };

  const snap = await loadSnapshot(ctx, actor, op.guildId);
  const planned = op.plan as Plan;
  const built = await withLang(planned.lang ?? currentLang(), () =>
    planners[op.kind]!.build(ctx, actor, snap, op.input),
  );
  const fresh = built.plan;
  const preview = redactSecrets(formatPlan(fresh, snap, { compact: true }));
  // jsonb reorders object keys, so compare key-order-independently.
  if (stableStringify(fresh.steps) !== stableStringify(planned.steps)) {
    await ctx.db
      .update(operations)
      .set({ status: "superseded" })
      .where(and(eq(operations.id, op.id), eq(operations.status, op.status)));
    return {
      status: "rejected",
      reason: t("Stopped because the server changed after the preview. Please plan again"),
      preview,
    };
  }
  if (hasErrors(fresh))
    return { status: "rejected", reason: t("This can't be applied because it has errors"), preview };

  const mode = await readApprovalMode(ctx, actor, op.guildId);
  if (mode === "readonly" && actor.source === "mcp" && op.kind !== "approval_mode")
    return { status: "rejected", reason: t("The approval mode is read only, so AI can't apply changes"), preview };
  // Approval guards AI requests; a person clicking in the dashboard has already reviewed the preview.
  const gated = actor.source === "mcp" || op.kind === "approval_mode";
  if (op.status === "planned" && gated && needsApproval(fresh, mode, snap))
    return requestApproval(ctx, actor, op.id, snap.guild.name, preview);
  if (op.status === "awaiting_approval" && (!op.approval || !(Date.parse(op.approval.expiresAt) > Date.now())))
    return { status: "rejected", reason: t("The approval expired") };

  const claimed = await ctx.db
    .update(operations)
    .set({ status: "applying", before: built.before, result: { ok: true, results: [] }, updatedAt: new Date() })
    .where(and(eq(operations.id, op.id), eq(operations.status, op.status)))
    .returning({ id: operations.id });
  if (!claimed.length) return { status: "rejected", reason: t("This operation is already being applied") };

  if (op.kind === "approval_mode") {
    const step = fresh.steps[0];
    if (step?.op !== "set_approval_mode") throw new AccessDenied(t("The approval mode is unchanged"));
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
      reason: t("There is no approver. For the local version, set APPROVER_USER_ID in .env to your Discord user ID"),
      preview,
    };
  const approval = await sendApprovalRequest(ctx, { operationId, approverId, guildName, preview }).catch(() => null);
  if (!approval)
    return {
      status: "rejected",
      reason: t(
        "The approval DM could not be sent. Check that you allow DMs from members of a server you share with the bot",
      ),
      preview,
    };
  if (!(await markAwaiting(ctx, operationId, approval)))
    return { status: "rejected", reason: t("This operation was already handled") };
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
          shown: () =>
            [t("{points} points", { points: step.total }), step.review && t("Ban review (never bans automatically)")]
              .filter(Boolean)
              .join("\n"),
        }).catch(() => console.error("moderation log failed"));
    },
    assignTicket: (step) => assign(ctx.db, op.guildId, step),
    runFeature: (step) => runFeature(ctx, op.guildId, step),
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
    .catch(() => console.error(t("The result could not be saved"), op.id));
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
    return { ok: false as const, message: t("This approval request was already handled") };

  const actor: Actor = { userId: op.actorUserId, source: op.source };
  if (source.via === "dm") {
    if (
      op.approval.approverId !== source.userId ||
      op.approval.channelId !== source.channelId ||
      op.approval.messageId !== source.messageId
    )
      return { ok: false as const, forbidden: true, message: t("Check the DM you received") };
  } else {
    if (source.actor.source !== "dashboard" || source.actor.userId !== op.approval.approverId)
      throw new AccessDenied(t("Only the person who asked for this can approve it"));
    if (approve && op.kind === "approval_mode")
      throw new AccessDenied(t("Approve changes to the approval mode in the Discord DM"));
  }
  const { approval } = op;
  // The buttons in the DM would otherwise stay after a decision in the dashboard.
  const closeDm = (content: string) => {
    if (source.via === "dashboard") inBackground(closeApproval(ctx, approval, content).catch(() => {}));
  };
  const expired = !(Date.parse(op.approval.expiresAt) > Date.now());
  if (!approve || expired) await loadSnapshot(ctx, actor, op.guildId);
  const settle = (status: "declined" | "superseded", error: string) =>
    ctx.db
      .update(operations)
      .set({ status, error, updatedAt: new Date() })
      .where(and(eq(operations.id, op.id), eq(operations.status, "awaiting_approval")));
  if (expired) {
    await settle("superseded", t("The approval expired"));
    closeDm(t("The approval expired. Ask your AI again"));
    return { ok: false as const, message: t("The approval expired. Ask your AI again") };
  }
  if (!approve) {
    const rows = await settle("declined", t("It was declined")).returning({ id: operations.id });
    if (!rows.length) return { ok: false as const, message: t("This approval request was already handled") };
    closeDm(t("Declined in the dashboard. Nothing was applied."));
    return { ok: true as const, status: "declined" as const, message: t("Declined") };
  }
  const started = await execute(ctx, actor, op);
  if (started.status !== "started")
    return {
      ok: false as const,
      retryable: true,
      message: started.status === "rejected" ? started.reason : t("Could not start applying this"),
    };
  closeDm(t("Approved in the dashboard."));
  return {
    ok: true as const,
    status: "started" as const,
    message: t("Approved. Applying changes: {total}…", { total: started.total }),
    actor,
  };
}
