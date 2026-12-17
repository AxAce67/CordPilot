import { currentLang, t } from "../i18n";
import { automationPlan } from "../automation/config";
import { levelsPlan } from "../levels";
import { staffPlan } from "../staff/cases";
import { securityPlan } from "../security";
import { publicationPlan } from "../messages/plan";
import { assignmentPlan } from "../modules/assignment";
import { reviewPlan } from "../modules/admissions";
import { stableStringify } from "../util";
import { AccessDenied, requireAdmin, type Actor, type Ctx } from "../access";
import { CommunitySchema, communityPlan, readCommunity, staffRoles } from "../modules/community";
import { approvalModes, operations } from "@cordpilot/db";
import { Routes, type APIGuildMember } from "discord-api-types/v10";
import { z } from "zod";
import { readApprovalMode } from "../approval";
import { formatPlan } from "../format";
import { exportSpec } from "../spec-export";
import { expandSelectors, fetchAllBans, fetchAllMembers, targetsFromLists } from "../members-bulk";
import { getModuleConfig } from "../modules/store";
import { buildTicketsPlan, TICKET_MODULE, type TicketsConfig } from "../modules/tickets";
import {
  buildActionPlan,
  buildMemberPlan,
  buildPlan,
  ServerActionsSchema,
  hasErrors,
  MemberActionsSchema,
  type Plan,
  type TargetMember,
} from "../plan";
import type { Snapshot } from "../snapshot";
import { ServerSpecSchema } from "../spec";
import { fetchResources, fetchTarget } from "./resources";

const BULK_THRESHOLD = 10;

interface Planner {
  build(
    ctx: Ctx,
    actor: Actor,
    snap: Snapshot,
    input: unknown,
  ): Promise<{ plan: Plan; input: unknown; before: unknown }>;
}

export const planners: Record<string, Planner> = {
  ticket_assignment: { build: (ctx, actor, snap, input) => assignmentPlan(ctx, actor, snap.guild.id, input) },
  member_review: { build: reviewPlan },
  automation: { build: automationPlan },
  levels: { build: levelsPlan },
  staff: { build: staffPlan },
  security: { build: securityPlan },
  publication: { build: publicationPlan },
  server_spec: {
    async build(ctx, actor, snap, raw) {
      const spec = ServerSpecSchema.parse(raw);
      return { plan: buildPlan(snap, spec), input: spec, before: exportSpec(snap) };
    },
  },
  server_actions: {
    async build(ctx, actor, snap, raw) {
      const actions = ServerActionsSchema.parse(raw);
      const { icon, banner, splash } = snap.guild.raw;
      return {
        plan: buildActionPlan(snap, await fetchResources(ctx, snap, actions), actions),
        input: actions,
        before: { icon, banner, splash },
      };
    },
  },
  approval_mode: {
    async build(ctx, actor, snap, raw) {
      const { mode } = z.object({ mode: z.enum(approvalModes) }).parse(raw);
      const guildId = snap.guild.id;
      const from = await readApprovalMode(ctx, actor, guildId);
      const plan: Plan = { guildId, steps: mode === from ? [] : [{ op: "set_approval_mode", mode, from }], issues: [] };
      return { plan, input: { mode }, before: { mode: from } };
    },
  },
  module_config: {
    async build(ctx, actor, snap, raw) {
      const { module, config, previous } = z
        .object({
          module: z.enum([TICKET_MODULE, "community"]),
          config: z.unknown(),
          previous: CommunitySchema.optional(),
        })
        .parse(raw);
      if (module === "community") {
        const current = await readCommunity(ctx, snap.guild.id);
        const saved = CommunitySchema.parse(current ?? { panels: [] });
        if (saved.verification || CommunitySchema.nullable().parse(config)?.verification) requireAdmin(snap);
        if (previous && stableStringify(previous) !== stableStringify(saved))
          throw new AccessDenied(t("The settings were changed. Please reload"));
        return {
          plan: communityPlan(snap, config, current, await staffRoles(ctx, snap.guild.id)),
          input: { module, config, previous: saved },
          before: { module, config: current, previous: CommunitySchema.parse(config ?? { panels: [] }) },
        };
      }
      const current = (await getModuleConfig(ctx, snap.guild.id, module)) as TicketsConfig | null;
      return {
        plan: buildTicketsPlan(snap, config ?? null, current),
        input: { module, config: config ?? null },
        before: { module, config: current },
      };
    },
  },
  member_actions: {
    async build(ctx, actor, snap, raw) {
      const guildId = snap.guild.id;
      const parsed = MemberActionsSchema.parse(raw);
      let members: APIGuildMember[] | undefined;
      let actions = parsed;
      let notes: string[] = [];
      if (parsed.some((a) => "select" in a && a.select)) {
        members = await fetchAllMembers(ctx.rest, guildId);
        ({ actions, notes } = expandSelectors(snap, members, parsed));
      }
      const userIds = [...new Set(actions.flatMap((a) => ("user" in a && a.user ? [a.user] : [])))];
      const targets = new Map<string, TargetMember>();
      if (userIds.length > BULK_THRESHOLD) {
        const [all, bans] = await Promise.all([
          members ?? fetchAllMembers(ctx.rest, guildId),
          fetchAllBans(ctx.rest, guildId),
        ]);
        for (const [id, t] of targetsFromLists(userIds, all, bans)) targets.set(id, t);
      } else
        for (const id of userIds)
          targets.set(
            id,
            await fetchTarget(
              ctx.rest,
              guildId,
              id,
              actions.some((a) => a.action === "unban" && a.user === id),
            ),
          );
      const pruneCounts = new Map<number, number>();
      for (const a of actions)
        if (a.action === "prune") {
          const roleIds = a.includeRoles.flatMap(
            (ref) => snap.roles.find((r) => r.id === ref || r.name === ref)?.id ?? [],
          );
          const query = new URLSearchParams({
            days: String(a.days),
            ...(roleIds.length ? { include_roles: roleIds.join(",") } : {}),
          });
          const res = (await ctx.rest.get(Routes.guildPrune(guildId), { query })) as { pruned: number };
          pruneCounts.set(a.days, res.pruned);
        }
      const plan = buildMemberPlan(snap, targets, actions, pruneCounts);
      plan.issues.push(...notes.map((message) => ({ level: "warning" as const, message })));
      return { plan, input: actions, before: Object.fromEntries(targets) };
    },
  },
};

export async function createOperation(
  ctx: Ctx,
  actor: Actor,
  snap: Snapshot,
  kind: string,
  input: unknown,
  revertOf?: string,
) {
  const guildId = snap.guild.id;
  const built = await planners[kind]!.build(ctx, actor, snap, input);
  const { plan } = built;
  const [op] = await ctx.db
    .insert(operations)
    .values({
      guildId,
      actorUserId: actor.userId,
      source: actor.source,
      kind,
      input: built.input,
      plan: { ...plan, lang: currentLang() },
      preview: formatPlan(plan, snap),
      revertOf: revertOf ?? null,
      status: plan.steps.length === 0 || hasErrors(plan) ? "superseded" : "planned",
    })
    .returning({ id: operations.id });
  return { operationId: op!.id, plan, preview: formatPlan(plan, snap, { compact: true }) };
}
