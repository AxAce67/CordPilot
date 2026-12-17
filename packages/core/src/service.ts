import { t } from "./i18n";
import { exportSpec } from "./spec-export";
import { normalizeChannelName } from "./plan/channels";
import { canUseChannel } from "./effective";
import { type Snapshot, CHANNEL_TYPE_TO_KIND } from "./snapshot";
import { fromBits, type PermissionName } from "./permissions";
import type { ApprovalMode } from "@cordpilot/db";
import { AccessDenied, loadAccess, loadSnapshot, type Actor, type Ctx } from "./access";
import { lockGuild, approverOf, readApprovalMode, isLooser, storeApprovalMode } from "./approval";
import type { ApplyResult } from "./apply";
import { TICKET_MODULE } from "./modules/tickets";
import { ownedOperation, type OperationRef } from "./operations/history";
import { createOperation } from "./operations/planning";
import type { Plan } from "./plan";
import { buildRevert } from "./revert";

export const planServerSpec = async (ctx: Ctx, actor: Actor, guildId: string, spec: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "server_spec", spec);

export const planMemberActions = async (ctx: Ctx, actor: Actor, guildId: string, actions: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "member_actions", actions);

export const planServerActions = async (ctx: Ctx, actor: Actor, guildId: string, actions: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "server_actions", actions);

export const planTicketsSetup = async (ctx: Ctx, actor: Actor, guildId: string, config: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "module_config", {
    module: TICKET_MODULE,
    config,
  });

export async function getApprovalMode(ctx: Ctx, actor: Actor, guildId: string) {
  await loadAccess(ctx, actor, guildId);
  return readApprovalMode(ctx, actor, guildId);
}

export async function setApprovalMode(ctx: Ctx, actor: Actor, guildId: string, mode: ApprovalMode) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  return ctx.db.transaction(async (db) => {
    const scoped = { ...ctx, db };
    if (!(await lockGuild(scoped, guildId)))
      throw new AccessDenied(t("Another operation is being checked. Please try again"));
    const current = await readApprovalMode(scoped, actor, guildId);
    if ((mode === "always" || mode === "auto") && !approverOf(actor))
      throw new AccessDenied(
        t("To approve by DM with the local version, set APPROVER_USER_ID in .env to your Discord user ID"),
      );
    if (!isLooser(mode, current)) {
      await storeApprovalMode(scoped, actor, guildId, mode);
      return { applied: true as const, mode, from: current };
    }
    return {
      applied: false as const,
      mode,
      from: current,
      ...(await createOperation(scoped, actor, snap, "approval_mode", { mode })),
    };
  });
}

export async function revertOperation(ctx: Ctx, actor: Actor, ref: OperationRef) {
  const op = await ownedOperation(ctx, actor, ref);
  const snap = await loadSnapshot(ctx, actor, op.guildId);
  if (op.status !== "applied" && op.status !== "failed")
    throw new AccessDenied(t("Only applied operations can be undone (status: {status})", { status: op.status }));
  if (!op.before || !op.result)
    throw new AccessDenied(t("This operation can't be undone because the earlier state was not recorded"));
  const revert = buildRevert(op.kind, op.plan as Plan, op.result as ApplyResult, op.before);
  const hasWork = Array.isArray(revert.input)
    ? revert.input.length > 0
    : Object.keys(revert.input as object).length > 0;
  if (!hasWork) return { operationId: null, plan: null, preview: t("There is nothing to undo."), notes: revert.notes };
  const planned = await createOperation(ctx, actor, snap, revert.kind, revert.input, op.id);
  return { ...planned, notes: revert.notes };
}

export const planLevels = async (ctx: Ctx, actor: Actor, guildId: string, input: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "levels", input);

export const planAssignment = async (ctx: Ctx, actor: Actor, guildId: string, input: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "ticket_assignment", input);

export const planMemberReview = async (ctx: Ctx, actor: Actor, guildId: string, input: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "member_review", input);

export const planCommunity = async (ctx: Ctx, actor: Actor, guildId: string, config: unknown, previous?: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "module_config", {
    module: "community",
    config,
    previous,
  });

export async function planChannelAccess(
  ctx: Ctx,
  actor: Actor,
  guildId: string,
  input: { channel: string; role: string; allow: PermissionName[]; deny: PermissionName[] },
) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  const target = snap.channels.find((c) => c.id === input.channel);
  if (!target || !CHANNEL_TYPE_TO_KIND[target.type] || !snap.roles.some((r) => r.id === input.role && !r.managed))
    throw new AccessDenied();
  const overwrites = target.overwrites
    .filter((o) => o.type === 0 && o.id !== input.role)
    .map((o) => ({ target: o.id, allow: fromBits(o.allow), deny: fromBits(o.deny) }));
  overwrites.push({ target: input.role, allow: input.allow, deny: input.deny });
  const channels = [{ id: target.id, name: target.name, type: CHANNEL_TYPE_TO_KIND[target.type], overwrites }];
  const parent = snap.channels.find((c) => c.id === target.parentId);
  const spec = parent ? { categories: [{ id: parent.id, name: parent.name, channels }] } : { channels };
  return createOperation(ctx, actor, snap, "server_spec", spec);
}

export const planPublication = async (ctx: Ctx, actor: Actor, guildId: string, input: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guildId), "publication", input);

export const planSecurity = async (ctx: Ctx, actor: Actor, guild: string, input: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guild), "security", input);

export const planStaff = async (ctx: Ctx, actor: Actor, guild: string, input: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guild), "staff", input);

export const planAutomation = async (ctx: Ctx, actor: Actor, guild: string, input: unknown) =>
  createOperation(ctx, actor, await loadSnapshot(ctx, actor, guild), "automation", input);

type CopyRequest = { channel: string; name: string; topic?: string };
export async function planChannelCopy(ctx: Ctx, actor: Actor, guildId: string, input: CopyRequest) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  return createOperation(ctx, actor, snap, "server_spec", copySpec(snap, input));
}
function copySpec(snap: Snapshot, input: CopyRequest) {
  const source = snap.channels.find((c) => c.id === input.channel);
  if (!source || !CHANNEL_TYPE_TO_KIND[source.type] || !canUseChannel(snap, input.channel))
    throw new AccessDenied(t("Check the channel to copy"));
  const name = normalizeChannelName(input.name, source.type);
  if (!name || snap.channels.some((c) => c.type === source.type && c.name === name))
    throw new AccessDenied(t("A channel with the same name exists"));
  const spec = exportSpec(snap);
  const parent = spec.categories?.find((g) => g.id === source.parentId);
  const original = (parent?.channels ?? spec.channels)?.find((c) => c.id === source.id);
  if (!original) throw new AccessDenied();
  const overwrites = source.overwrites.map((o) => ({
    target: o.type === 1 ? "member:" + o.id : o.id,
    allow: fromBits(o.allow),
    deny: fromBits(o.deny),
  }));
  const channels = [
    { ...original, id: undefined, name, topic: input.topic ?? original.topic, syncPermissions: undefined, overwrites },
  ];
  return parent ? { categories: [{ id: parent.id, name: parent.name, channels }] } : { channels };
}
