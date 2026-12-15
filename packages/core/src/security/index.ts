import { t, type Key } from "../i18n";
import { intentStatus } from "./intents";
import { describeChanges } from "../plan/describe";
import { detections } from "@cordpilot/db";
import { and, desc, eq, gte } from "drizzle-orm";
import { PermissionFlagsBits as P } from "discord-api-types/v10";
import { AccessDenied, readAccess, requireAdmin, type Actor, type Ctx } from "../access";
import { getModuleConfig } from "../modules/store";
import { channelPermissions } from "../effective";
import { has } from "../permissions";
import { stableStringify } from "../util";
import type { Snapshot } from "../snapshot";
import type { Plan } from "../plan/types";
import { initial, options, policy, securityChange, type Policy, type Rule } from "./schema";
import { locks, planLocks } from "./lock";

const storedPolicy = policy.strip();
export async function readPolicy(ctx: Ctx, guild: string) {
  return storedPolicy.parse((await getModuleConfig(ctx, guild, "security")) ?? initial);
}
export async function securityOverview(ctx: Ctx, actor: Actor, guild: string, days = 7) {
  const snap = await readAccess(ctx, actor, guild);
  requireAdmin(snap);
  const [config, locked, intents, events] = await Promise.all([
    readPolicy(ctx, guild),
    locks(ctx, guild),
    intentStatus(ctx.rest).catch(() => null),
    ctx.db
      .select()
      .from(detections)
      .where(and(eq(detections.guildId, guild), gte(detections.createdAt, new Date(Date.now() - days * 86400000))))
      .orderBy(desc(detections.createdAt))
      .limit(100),
  ]);
  const missing = [
    "ManageMessages",
    "ModerateMembers",
    "ManageRoles",
    "ManageChannels",
    "ViewAuditLog",
    "KickMembers",
    "BanMembers",
  ].filter((k) => !has(BigInt(snap.bot.permissions), P[k as keyof typeof P]));
  return {
    config,
    locked: locked.map((x) => x.channelId),
    events,
    missing,
    intents,
    admins: snap.roles.filter((r) => has(BigInt(r.permissions), P.Administrator)).map((r) => r.name),
  };
}
function configure(plan: Plan, snap: Snapshot, v: Policy, current: Policy) {
  const error = (message: string) => plan.issues.push({ level: "error", message });
  const check = (flag: bigint, key: Key) => {
    if (!has(BigInt(snap.bot.permissions), flag))
      error(t("The bot needs these permissions: {permissions}", { permissions: t(key) }));
  };
  const active = (Object.keys(options) as Rule[]).filter((k) => v[k] !== "off");
  const actions = active.map((k) => v[k]);
  if (actions.includes("timeout")) check(P.ModerateMembers, "Timeout Members (ModerateMembers)");
  if (actions.includes("kick")) check(P.KickMembers, "Kick Members (KickMembers)");
  if (actions.includes("ban")) check(P.BanMembers, "Ban Members (BanMembers)");
  if (
    actions.includes("delete") ||
    (v.clean && !["off", "monitor"].includes(v.honeypot)) ||
    (["spam", "invite", "phishing", "mentions", "honeypot"] as const).some((k) => !["monitor", "off"].includes(v[k]))
  )
    check(P.ManageMessages, "Manage Messages (ManageMessages)");
  if (v.nuke !== "off") check(P.ViewAuditLog, "View Audit Log (ViewAuditLog)");
  if (v.phishing !== "off" && !v.domains.length) error(t("Add domains to block"));
  if (v.honeypot !== "off" && !v.trap) error(t("Choose the do-not-post channel"));
  if (v.trap === "new" && v.honeypot === "off") error(t("Choose what to detect"));
  if (v.trap && v.trap !== "new" && (v.trap === v.log || v.channels.includes(v.trap)))
    error(t("Notification and exempt channels can't be the do-not-post channel"));
  for (const id of [v.trap, v.log, ...v.channels])
    if (id && id !== "new" && !snap.channels.some((c) => c.id === id && c.type === 0))
      error(t("Check the text channel {channel}", { channel: id }));
  for (const c of snap.channels.filter((c) => c.id === v.log || c.id === v.trap)) {
    const perms = channelPermissions(snap, { userId: snap.bot.userId, roleIds: snap.bot.roleIds ?? [] }, c);
    if (!has(perms, P.ViewChannel | P.SendMessages)) error(t("The bot can't post in #{channel}", { channel: c.name }));
    if (c.id === v.trap && !has(perms, P.EmbedLinks))
      error(t("The bot needs Embed Links in #{channel}", { channel: c.name }));
    if (c.id === v.log && has(channelPermissions(snap, { roleIds: [] }, c), P.ViewChannel))
      plan.issues.push({
        level: "warning",
        message: t("@everyone can see the notification channel #{channel}", { channel: c.name }),
      });
  }
  if (v.roles.some((id) => id === snap.guild.id || !snap.roles.some((r) => r.id === id)))
    error(t("Check the exempt roles"));
  if (v.trap === "new") {
    check(P.ManageChannels, "Manage Channels (ManageChannels)");
    plan.steps.push({
      op: "create_channel",
      name: t("do-not-post"),
      ref: "security-trap",
      parent: null,
      type: 0,
      body: { topic: t("Do not post here") },
    });
  }
  if (v.honeypot !== "off" && v.trap && (v.trap !== current.trap || current.honeypot === "off"))
    plan.steps.push({ op: "trap_notice", channelId: v.trap });
  if (stableStringify(v) !== stableStringify(current))
    plan.steps.push({
      op: "set_module_config",
      module: "security",
      config: { ...v, enabled: !!active.length },
      summary: describeChanges("security", current, v, snap),
    });
}
export async function securityPlan(ctx: Ctx, _actor: Actor, snap: Snapshot, raw: unknown) {
  requireAdmin(snap);
  const input = securityChange.parse(raw);
  const guildId = snap.guild.id;
  const plan: Plan = { guildId, steps: [], issues: [] };
  if (input.action !== "configure") {
    if (!has(BigInt(snap.bot.permissions), P.ManageRoles))
      plan.issues.push({ level: "error", message: t("The bot needs Manage Roles") });
    await planLocks(ctx, snap, plan, input.channels, input.action === "unlock");
    return { plan, input, before: { action: input.action === "lock" ? "unlock" : "lock", channels: input.channels } };
  }
  const current = await readPolicy(ctx, guildId);
  if (input.previous && stableStringify(input.previous) !== stableStringify(current))
    throw new AccessDenied(t("The settings were changed. Please reload"));
  configure(plan, snap, input.config, current);
  return { plan, input: { ...input, previous: current }, before: { action: "configure", config: current } };
}
