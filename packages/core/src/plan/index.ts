import { PermissionFlagsBits } from "discord-api-types/v10";
import { has } from "../permissions";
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
  if (touchesRoles && !has(ctx.botPerms, PermissionFlagsBits.ManageRoles))
    ctx.error("Botに「ロールの管理 (ManageRoles)」権限がありません");
  if (touchesChannels && !has(ctx.botPerms, PermissionFlagsBits.ManageChannels))
    ctx.error("Botに「チャンネルの管理 (ManageChannels)」権限がありません");
}
