import { PermissionFlagsBits } from "discord-api-types/v10";
import type { Snapshot } from "../snapshot";
import type { ServerSpec } from "../spec";
import { planChannels } from "./channels";
import { PlanContext } from "./context";
import { planDeletes } from "./deletes";
import { planGuild } from "./guild";
import { planRoleOrder } from "./order";
import { planRoles } from "./roles";
import type { Plan, Step } from "./types";

export * from "./types";
export { buildMemberPlan, MemberActionsSchema, type MemberAction, type TargetMember } from "./members";

export function buildPlan(snap: Snapshot, spec: ServerSpec): Plan {
  const ctx = new PlanContext(snap);
  const roles = planRoles(ctx, spec.roles);
  const channels = planChannels(ctx, spec.categories, spec.channels);
  const roleOrder = planRoleOrder(ctx, roles.declared);
  const guild = planGuild(ctx, spec.guild, [...channels.categoryCreates, ...channels.creates]);
  const deletes = planDeletes(ctx, spec.delete);
  const steps = [
    ...roles.creates,
    ...roles.updates,
    ...(roleOrder ? [roleOrder] : []),
    ...channels.categoryCreates,
    ...channels.categoryUpdates,
    ...channels.creates,
    ...channels.updates,
    ...(channels.order ? [channels.order] : []),
    ...(guild ? [guild] : []),
    ...deletes.channels,
    ...deletes.roles,
  ];
  checkBotPermissions(ctx, steps);
  return { guildId: snap.guild.id, steps, issues: ctx.issues };
}

function checkBotPermissions(ctx: PlanContext, steps: Step[]) {
  const touchesRoles = steps.some(
    (s) => s.op.endsWith("_role") || s.op === "reorder_roles" || ((s.op === "create_channel" || s.op === "update_channel") && s.overwrites),
  );
  const touchesChannels = steps.some((s) => s.op.endsWith("_channel") || s.op === "reorder_channels");
  if (touchesRoles) ctx.requirePermission(PermissionFlagsBits.ManageRoles, "ロールの管理 (ManageRoles)");
  if (touchesChannels) ctx.requirePermission(PermissionFlagsBits.ManageChannels, "チャンネルの管理 (ManageChannels)");
}
