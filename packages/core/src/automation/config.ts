import { currentLang, t, type Lang } from "../i18n";
import { describeChanges } from "../plan/describe";
import { Routes, PermissionFlagsBits as P } from "discord-api-types/v10";
import { executions, operations } from "@cordpilot/db";
import { and, ne, desc, eq } from "drizzle-orm";
import { AccessDenied, requireAdmin, readAccess, type Ctx, type Actor } from "../access";
import { readCommunity } from "../modules/community";
import { getModuleConfig, saveModuleConfig } from "../modules/store";
import { PlanContext } from "../plan/context";
import { channelPermissions } from "../effective";
import { has } from "../permissions";
import type { Snapshot } from "../snapshot";
import type { Plan } from "../plan";
import { stableStringify } from "../util";
import { actionsFor, automationChange, automation, type Automation } from "./schema";
export const initial = (): Automation => ({
  schedule: "off",
  keep: 7,
  rules: [],
  commands: [],
  lobbies: [],
  profile: {
    language: currentLang(),
    color: "#555555",
    denied: t("You don't have permission."),
    waiting: t("Please wait a moment and try again."),
  },
  workflowsOn: false,
  commandsOn: false,
  voiceOn: false,
});
/** The language for messages everyone in the server sees. */
export async function serverLang(ctx: Ctx, guild: string): Promise<Lang> {
  const value = await getModuleConfig(ctx, guild, "automation");
  if (value) return automation.strip().parse(value).profile.language;
  // Without bot settings, the language of whoever last changed the server is the best hint.
  const last = await ctx.db.query.operations.findFirst({
    columns: { plan: true },
    where: eq(operations.guildId, guild),
    orderBy: desc(operations.createdAt),
  });
  return (last?.plan as Plan | undefined)?.lang ?? currentLang();
}
export async function readAutomation(ctx: Ctx, guild: string) {
  const value = await getModuleConfig(ctx, guild, "automation");
  return value ? automation.strip().parse(value) : initial();
}
export async function automationPage(ctx: Ctx, actor: Actor, guild: string) {
  requireAdmin(await readAccess(ctx, actor, guild));
  const config = await readAutomation(ctx, guild);
  const history = await ctx.db
    .select({ label: executions.label, status: executions.status, created: executions.created })
    .from(executions)
    .where(and(eq(executions.guild, guild), ne(executions.status, "cooldown")))
    .orderBy(desc(executions.created))
    .limit(50);
  return { config, history };
}
function validate(c: Automation, snap: Snapshot, gate: boolean) {
  const check = new PlanContext(snap);
  function channel(id: string, voice = false) {
    const target = snap.channels.find((t) => t.id === id && t.type === (voice ? 2 : 0));
    if (!target) return check.error("Channel unavailable: " + id);
    const permissions = channelPermissions(snap, { userId: snap.bot.userId, roleIds: snap.bot.roleIds ?? [] }, target);
    if (
      !has(
        permissions,
        P.ViewChannel |
          (voice
            ? P.Connect | P.MoveMembers | P.ManageChannels | P.ManageRoles | P.SendMessages
            : P.SendMessages | P.EmbedLinks),
      )
    )
      check.error("Bot permissions: #" + target.name);
  }
  function role(id: string) {
    if (!snap.roles.some((r) => r.id === id)) check.error("Unknown role: " + id);
  }
  if (c.voiceOn) {
    if (!c.lobbies.length) check.error("Select a voice lobby");
    if (new Set(c.lobbies.map((l) => l.lobby)).size !== c.lobbies.length)
      check.error(t("The same lobby is used twice"));
    for (const l of c.lobbies) {
      channel(l.lobby, true);
      if (l.category && !snap.channels.some((t) => t.id === l.category && t.type === 4))
        check.error("Unknown category: " + l.category);
    }
    check.requirePermission(P.ManageChannels, "Manage Channels (ManageChannels)");
    check.requirePermission(P.ManageRoles, "Manage Roles (ManageRoles)");
  }
  if (c.events) {
    channel(c.events.channel);
    if (c.events.role) role(c.events.role);
    if (c.events.role === snap.guild.id) check.error(t("@everyone can't be used here"));
  }
  if (
    new Set(c.commands.map((r) => r.name)).size !== c.commands.length ||
    new Set(c.rules.map((r) => r.name)).size !== c.rules.length
  )
    check.error(t("A name is used twice"));
  if (c.commandsOn)
    for (const cmd of c.commands) {
      if (cmd.role) role(cmd.role);
      if (cmd.channel) channel(cmd.channel);
    }
  for (const { trigger, action: a, enabled } of c.rules) {
    if (!actionsFor(trigger.type).includes(a.type)) check.error("Invalid trigger / action");
    if (!c.workflowsOn || !enabled) continue;
    if (trigger.type === "keyword") channel(trigger.channel);
    if (trigger.type === "role") role(trigger.role);
    if (a.type === "post") channel(a.channel);
    if (a.type === "review" && !gate) check.error(t("Turn on verification first"));
  }
  return check.issues;
}
export async function automationPlan(ctx: Ctx, _actor: Actor, snap: Snapshot, raw: unknown) {
  requireAdmin(snap);
  const input = automationChange.parse(raw),
    { config, previous } = input,
    guildId = snap.guild.id;
  if (stableStringify(previous) !== stableStringify(await readAutomation(ctx, guildId)))
    throw new AccessDenied(t("The settings changed. Please reload"));
  const issues = validate(config, snap, !!(await readCommunity(ctx, guildId))?.verification);
  const summary = describeChanges("automation", previous, config, snap);
  const plan: Plan = {
    guildId,
    issues,
    steps: summary.length
      ? [{ op: "set_module_config", module: "automation", config: { ...config, enabled: true }, summary }]
      : [],
  };
  return { plan, input, before: { config: previous, previous: config } };
}
export async function saveAutomation(ctx: Ctx, guild: string, value: unknown) {
  const { profile } = automation.strip().parse(value);
  const old = (await readAutomation(ctx, guild)).profile;
  const body: Record<string, string | null> = {};
  if (profile.nick !== old.nick) body.nick = profile.nick ?? null;
  if (profile.avatar !== old.avatar) body.avatar = profile.avatar ?? null;
  if (Object.keys(body).length) await ctx.rest.patch(Routes.guildMember(guild, "@me"), { body });
  await saveModuleConfig(ctx, guild, "automation", value);
}
