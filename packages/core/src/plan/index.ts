import { PermissionFlagsBits } from "discord-api-types/v10";
import type { Snapshot } from "../snapshot";
import type { ServerSpec } from "../spec";
import { planChannels } from "./channels";
import { PlanContext } from "./context";
import { planDeletes } from "./deletes";
import { planRoles } from "./roles";
import type { Plan, Step } from "./types";

export * from "./types";

export function buildPlan(snap: Snapshot, spec: ServerSpec): Plan {
  const ctx = new PlanContext(snap);
  const roles = planRoles(ctx, spec.roles);
  const channels = planChannels(ctx, spec.categories, spec.channels);
  const deletes = planDeletes(ctx, spec.delete);
  const steps = [
    ...roles.creates,
    ...roles.updates,
    ...channels.categoryCreates,
    ...channels.categoryUpdates,
    ...channels.creates,
    ...channels.updates,
    ...deletes.channels,
    ...deletes.roles,
  ];
  checkBotPermissions(ctx, steps);
  return { guildId: snap.guild.id, steps, issues: ctx.issues };
}

function checkBotPermissions(ctx: PlanContext, steps: Step[]) {
  const touchesRoles = steps.some(
    (s) =>
      s.op.endsWith("_role") ||
      (s.op === "create_channel" && s.overwrites) ||
      (s.op === "update_channel" && s.changes.overwrites),
  );
  const touchesChannels = steps.some((s) => s.op.endsWith("_channel"));
  if (touchesRoles) ctx.requirePermission(PermissionFlagsBits.ManageRoles, "ロールの管理 (ManageRoles)");
  if (touchesChannels) ctx.requirePermission(PermissionFlagsBits.ManageChannels, "チャンネルの管理 (ManageChannels)");
}
