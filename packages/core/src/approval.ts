import { currentLang, t, withLang } from "./i18n";
import { previewMarkdown } from "./format/discord";
import { approvalSettings, operations, type ApprovalMode } from "@cordpilot/db";
import { Routes, type APIChannel, type APIMessage } from "discord-api-types/v10";
import { and, eq, sql } from "drizzle-orm";
import { DANGEROUS_PERMISSIONS } from "./permissions";
import type { Plan, Step } from "./plan";
import type { Snapshot } from "./snapshot";
import type { Actor, Ctx } from "./access";

type Approval = NonNullable<(typeof operations.$inferSelect)["approval"]>;
const APPROVAL_TTL_MS = 10 * 60_000;
const STRICTNESS: Record<ApprovalMode, number> = { off: 0, auto: 1, always: 2, readonly: 3 };

export const isLooser = (next: ApprovalMode, current: ApprovalMode) => STRICTNESS[next] < STRICTNESS[current];

const settingsUser = (actor: Actor) => actor.userId ?? "local";

export function approverOf(actor: Actor): string | null {
  return actor.userId ?? process.env.APPROVER_USER_ID ?? null;
}

export async function readApprovalMode(ctx: Ctx, actor: Actor, guildId: string): Promise<ApprovalMode> {
  const row = await ctx.db.query.approvalSettings.findFirst({
    where: and(eq(approvalSettings.guildId, guildId), eq(approvalSettings.userId, settingsUser(actor))),
  });
  return row?.mode ?? (actor.userId ? "always" : "off");
}

export async function storeApprovalMode(ctx: Ctx, actor: Actor, guildId: string, mode: ApprovalMode) {
  await ctx.db
    .insert(approvalSettings)
    .values({ guildId, userId: settingsUser(actor), mode })
    .onConflictDoUpdate({
      target: [approvalSettings.guildId, approvalSettings.userId],
      set: { mode, updatedAt: new Date() },
    });
}

const dangerousBits = (bits: unknown) => typeof bits === "string" && (BigInt(bits) & DANGEROUS_PERMISSIONS) !== 0n;

export function isDangerous(step: Step, snap: Snapshot): boolean {
  switch (step.op) {
    case "trap_notice":
    case "lockdown":
    case "publish":
      return true;
    case "staff_case":
    case "review_member":
      return true;
    case "set_module_config":
      return ["community", "security", "staff", "automation", "levels"].includes(step.module);
    case "create_role":
      return dangerousBits(step.body.permissions);
    case "update_role":
      return step.body.permissions !== undefined;
    case "create_channel":
    case "update_channel":
      return step.overwrites !== undefined;
    case "add_member_role":
      return dangerousBits(snap.roles.find((r) => r.id === step.roleId)?.permissions);
    case "update_member":
      return typeof step.timeoutMinutes === "number";
    case "kick_member":
    case "ban_member":
    case "prune_members":
    case "reorder_roles":
    case "update_guild":
    case "update_automod":
    case "update_onboarding":
    case "set_approval_mode":
      return true;
    default:
      return step.op.startsWith("delete_");
  }
}

export function needsApproval(plan: Plan, mode: ApprovalMode, snap: Snapshot): boolean {
  if (plan.steps.some((s) => s.op === "set_approval_mode")) return true;
  if (mode === "always" || mode === "readonly") return true;
  if (mode === "off") return false;
  return plan.steps.some((s) => isDangerous(s, snap));
}

export async function sendApprovalRequest(
  ctx: Ctx,
  opts: { operationId: string; approverId: string; guildName: string; preview: string },
) {
  const expiresAt = new Date(Date.now() + APPROVAL_TTL_MS);
  const dm = (await ctx.rest.post(Routes.userChannels(), { body: { recipient_id: opts.approverId } })) as APIChannel;
  const time = Math.floor(expiresAt.getTime() / 1000);
  const message = (await ctx.rest.post(Routes.channelMessages(dm.id), {
    body: {
      content: [
        `**${t("Approve this change?")}**`,
        t("Valid until <t:{time}:t> (<t:{time}:R>). Decline it if you did not ask for it.", { time }),
      ].join("\n"),
      embeds: [{ title: opts.guildName, description: previewMarkdown(opts.preview), color: 0xf0b232 }],
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 3, label: t("Approve and apply"), custom_id: `cp:approve:${opts.operationId}` },
            { type: 2, style: 4, label: t("Decline"), custom_id: `cp:decline:${opts.operationId}` },
          ],
        },
      ],
      allowed_mentions: { parse: [] },
    },
  })) as APIMessage;
  return { channelId: dm.id, messageId: message.id, expiresAt: expiresAt.toISOString(), approverId: opts.approverId };
}

/** Replaces the question in the DM and removes its buttons. */
export async function closeApproval(ctx: Ctx, approval: Approval, content: string) {
  const path = Routes.channelMessage(approval.channelId, approval.messageId);
  const message = (await ctx.rest.get(path)) as APIMessage;
  const embeds = message.embeds.map((embed) => ({ ...embed, color: 0x80848e }));
  await ctx.rest.patch(path, { body: { content, embeds, components: [] } });
}

export async function expireApprovals(ctx: Ctx) {
  const waiting = eq(operations.status, "awaiting_approval");
  const late = await ctx.db
    .select({ id: operations.id, approval: operations.approval, plan: operations.plan })
    .from(operations)
    .where(and(waiting, sql`(${operations.approval}->>'expiresAt')::timestamptz <= now()`))
    .limit(20);
  for (const { id, approval, plan } of late)
    await withLang((plan as Plan).lang ?? currentLang(), async () => {
      const [closed] = await ctx.db
        .update(operations)
        .set({ status: "superseded", error: t("The approval expired"), updatedAt: new Date() })
        .where(and(eq(operations.id, id), waiting))
        .returning({ id: operations.id });
      if (closed && approval)
        await closeApproval(ctx, approval, t("The approval expired. Ask your AI again")).catch(() => {});
    });
}

export async function markAwaiting(
  ctx: Ctx,
  operationId: string,
  approval: Awaited<ReturnType<typeof sendApprovalRequest>>,
) {
  const rows = await ctx.db
    .update(operations)
    .set({ status: "awaiting_approval", approval, updatedAt: new Date() })
    .where(and(eq(operations.id, operationId), eq(operations.status, "planned")))
    .returning({ id: operations.id });
  return rows.length > 0;
}

export async function lockGuild(ctx: Ctx, guildId: string) {
  const [row] = await ctx.db.execute(sql`select pg_try_advisory_xact_lock(hashtext(${guildId}),20) as locked`);
  return row?.locked === true;
}
