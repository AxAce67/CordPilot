import { PermissionFlagsBits } from "discord-api-types/v10";
import type { Snapshot } from "../snapshot";
import type { ServerSpec } from "../spec";
import { planChannels } from "./channels";
import { PlanContext } from "./context";
import { planAutoMod } from "./automod";
import { planCommunity } from "./community";
import { planDeletes } from "./deletes";
import { planExpressions } from "./expressions";
import { planGuild, planWidget } from "./guild";
import { planRoleOrder } from "./order";
import { planRoles } from "./roles";
import type { Plan, Step } from "./types";

export * from "./types";
export {
  EventActionSchema,
  FunActionSchema,
  buildActionPlan,
  ServerActionsSchema,
  type MessageInfo,
  type ServerAction,
  type ServerResources,
} from "./actions";
export {
  buildMemberPlan,
  MemberActionsSchema,
  MemberSelectorSchema,
  type MemberAction,
  type MemberSelector,
  type TargetMember,
} from "./members";

export function buildPlan(snap: Snapshot, spec: ServerSpec): Plan {
  const ctx = new PlanContext(snap);
  const roles = planRoles(ctx, spec.roles);
  const channels = planChannels(ctx, spec.categories, spec.channels);
  const roleOrder = planRoleOrder(ctx, roles.declared);
  const created = [...channels.categoryCreates, ...channels.creates];
  const guild = planGuild(ctx, spec.guild, created);
  const widget = planWidget(ctx, spec.guild, created);
  const expressions = planExpressions(ctx, spec.emojis, spec.stickers, spec.soundboard, spec.delete);
  const automod = planAutoMod(ctx, spec.automod, spec.delete, created);
  const community = planCommunity(
    ctx,
    spec.welcomeScreen,
    spec.onboarding,
    created,
    spec.guild?.community ?? snap.guild.features.includes("COMMUNITY"),
  );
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
    ...(widget ? [widget] : []),
    ...expressions,
    ...automod,
    ...community,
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
      s.op === "reorder_roles" ||
      ((s.op === "create_channel" || s.op === "update_channel") && s.overwrites),
  );
  const touchesChannels = steps.some((s) => s.op.endsWith("_channel") || s.op === "reorder_channels");
  if (touchesRoles) ctx.requirePermission(PermissionFlagsBits.ManageRoles, "Manage Roles (ManageRoles)");
  if (touchesChannels) ctx.requirePermission(PermissionFlagsBits.ManageChannels, "Manage Channels (ManageChannels)");
}
