import { t } from "../i18n";
import { channelPermissions } from "../effective";
import { PermissionFlagsBits as P, Routes, type APIGuildMember } from "discord-api-types/v10";
import { z } from "zod";
import { readAccess, type Actor, type Ctx } from "../access";
import { exportStructure } from "../spec-export";
import { DANGEROUS_PERMISSIONS, has, ALL_PERMISSIONS, fromBits, toBits } from "../permissions";
import { PlanContext } from "../plan/context";
import type { Plan, Step } from "../plan/types";
import { describeChanges } from "../plan/describe";
import { fetchAutoMod, fetchAccessSnapshot, type AccessSnapshot, type Snapshot } from "../snapshot";
import { stableStringify } from "../util";
import { TICKET_MODULE, type TicketsConfig } from "./tickets";
import { requiresWeb, roleLimit } from "./community-text";
import { getModuleConfig } from "./store";

const id = z.string().regex(/^\d{17,20}$/);
const https = z
  .string()
  .max(512)
  .url()
  .regex(/^https:\/\//i)
  .refine((v) => !v.toLowerCase().includes("/webhooks/"));
const card = z.object({
  image: https.optional(),
  link: z.object({ label: z.string().trim().min(1).max(80), url: https }).optional(),
  title: z.string().trim().min(1).max(256),
  description: z.string().max(3500),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
});
const notice = card.extend({ channelId: id });
const method = z.enum(["button", "web", "manual"]);
const gate = notice.omit({ link: true }).extend({
  mode: method,
  verified: id,
  pending: id.optional(),
  label: z.string().trim().min(1).max(80),
  minutes: z.number().int().min(1).max(40320),
  expiry: z.enum(["expire", "review"]),
  youngHours: z.number().int().min(0).max(8760),
  youngMode: z.enum(["web", "manual"]),
  raidMinutes: z.number().int().min(0).max(1440),
  raidMode: z.enum(["web", "manual"]),
});
export const CommunitySchema = z.object({
  verification: gate.optional(),
  dm: card.optional(),
  joinRole: id.optional(),
  welcome: notice.optional(),
  leave: notice.optional(),
  panels: z
    .array(
      z.object({
        key: z.literal("roles"),
        description: z.string().max(4096).optional(),
        title: z.string().trim().min(1).max(256),
        channelId: id,
        style: z.enum(["buttons", "select"]),
        roleIds: z
          .array(id)
          .min(1)
          .max(25)
          .refine((ids) => new Set(ids).size === ids.length),
      }),
    )
    .max(1),
});
type Input = z.infer<typeof CommunitySchema>;
type Panel = Input["panels"][number] & { messageId?: string };
type Stored = Omit<Input, "panels"> & {
  enabled: true;
  verification?: z.infer<typeof gate> & { messageId?: string };
  panels: Panel[];
};

export async function readCommunity(ctx: Ctx, guild: string) {
  return (await getModuleConfig(ctx, guild, "community")) as Stored | null;
}

export async function staffRoles(ctx: Ctx, guild: string) {
  const tickets = (await getModuleConfig(ctx, guild, TICKET_MODULE)) as TicketsConfig | null;
  return new Set(tickets?.types.flatMap((t) => t.staffRoleIds));
}

const safe = toBits([
  "ViewChannel",
  "ReadMessageHistory",
  "SendMessages",
  "Connect",
  "Speak",
  "AddReactions",
  "UseVAD",
  "EmbedLinks",
  "AttachFiles",
  "UseExternalEmojis",
  "SendMessagesInThreads",
]);
export function canAssign(ctx: PlanContext<AccessSnapshot>, id: string) {
  const role = ctx.snap.roles.find((r) => r.id === id);
  return (
    role &&
    !role.managed &&
    role.id !== ctx.snap.guild.id &&
    !ctx.whoCannotManage(role) &&
    !(BigInt(role.permissions) & ~safe) &&
    !ctx.snap.channels.some((c) => c.overwrites.some((o) => o.id === id && BigInt(o.allow) & ~safe))
  );
}

export async function management(ctx: Ctx, actor: Actor, guild: string) {
  const [snap, rules] = await Promise.all([readAccess(ctx, actor, guild), fetchAutoMod(ctx.rest, guild)]);
  const { roles = [], categories = [], channels = [], automod = [] } = exportStructure({ ...snap, automod: rules });
  const plan = new PlanContext(snap);
  const [staff, community] = await Promise.all([staffRoles(ctx, guild), readCommunity(ctx, guild)]);
  const overrides = Object.fromEntries(
    snap.channels.map((c) => [
      c.id,
      c.overwrites
        .filter((o) => o.type === 0)
        .map((o) => ({ role: o.id, allow: fromBits(o.allow), deny: fromBits(o.deny) })),
    ]),
  );
  return {
    everyone: Object.fromEntries(
      snap.channels.map((c) => {
        const bits = channelPermissions(snap, { roleIds: [] }, c);
        return [
          c.id,
          !has(bits, P.ViewChannel)
            ? "private"
            : !has(bits, c.type === 2 || c.type === 13 ? P.Connect : P.SendMessages)
              ? "restricted"
              : "open",
        ];
      }),
    ),
    webReady: turnstileReady(),
    roles,
    categories,
    channels,
    automod,
    canReadAutoMod: rules !== null,
    overrides,
    permissions: fromBits(ALL_PERMISSIONS),
    dangerous: fromBits(DANGEROUS_PERMISSIONS),
    assignable: roles.filter((r) => !staff.has(r.id!) && canAssign(plan, r.id!)).map((r) => r.id!),
    community: CommunitySchema.parse(community ?? { panels: [] }),
  };
}

function turnstileReady() {
  return !!(process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);
}
function gateSteps(ctx: PlanContext<Snapshot>, next: Stored | null, current: Stored | null, steps: Step[]) {
  const v = next?.verification,
    old = current?.verification;
  if (old?.messageId && old.channelId !== v?.channelId)
    steps.push({ op: "delete_panel_message", panelKey: "verify", channelId: old.channelId, messageId: old.messageId });
  if (!v) return;
  if (requiresWeb(v) && !turnstileReady()) ctx.error(t("Verification on the web needs Turnstile keys"));
  const reserved = [v.verified, v.pending].filter(Boolean);
  if (
    new Set(reserved).size !== reserved.length ||
    [next.joinRole, ...(next.panels[0]?.roleIds ?? [])].some((r) => r && reserved.includes(r))
  )
    ctx.error(t("Choose separate roles that are only used for verification"));
  const body = {
    embeds: [
      {
        title: v.title,
        description: v.description || undefined,
        color: parseInt(v.color.slice(1), 16),
        image: v.image ? { url: v.image } : undefined,
      },
    ],
    components: [{ type: 1, components: [{ type: 2, style: 1, label: v.label, custom_id: "cp-verify" }] }],
    allowed_mentions: { parse: [] },
  };
  const base = { panelKey: "verify", channelId: v.channelId, body };
  if (old?.messageId && old.channelId === v.channelId) {
    v.messageId = old.messageId;
    if (stableStringify(old) !== stableStringify(v))
      steps.push({ ...base, op: "update_panel", messageId: old.messageId });
  } else steps.push({ ...base, op: "post_panel" });
}
function panelBody(panel: Panel, snap: Snapshot) {
  const options = panel.roleIds.map((value) => ({
    value,
    label: snap.roles.find((r) => r.id === value)?.name ?? value,
  }));
  const components =
    panel.style === "select"
      ? [{ type: 3, custom_id: "cp-role:select", options }]
      : options.map((o) => ({ type: 2, style: 2, label: o.label.slice(0, 80), custom_id: "cp-role:" + o.value }));
  return {
    embeds: [{ title: panel.title, description: panel.description }],
    components: [{ type: 1, components }],
    allowed_mentions: { parse: [] },
  };
}

export function communityPlan(snap: Snapshot, raw: unknown, current: Stored | null, staff = new Set<string>()): Plan {
  const ctx = new PlanContext(snap);
  const steps: Step[] = [];
  const next: Stored | null = raw == null ? null : { ...CommunitySchema.parse(raw), enabled: true };
  const panel = next?.panels[0],
    old = current?.panels[0];
  const ids = [...(panel?.roleIds ?? []), ...(next?.joinRole ? [next.joinRole] : [])];
  gateSteps(ctx, next, current, steps);
  const gate = next?.verification;
  if (gate) ids.push(gate.verified, ...(gate.pending ? [gate.pending] : []));
  if (ids.length || current?.joinRole || old) ctx.requirePermission(P.ManageRoles, "Manage Roles");
  for (const id of ids)
    if (staff.has(id) || !canAssign(ctx, id))
      ctx.error(t("This role can't be given automatically: {role}", { role: id }));
  for (const item of [gate, panel, next?.welcome, next?.leave]) {
    if (!item) continue;
    ctx.requirePermission(P.SendMessages, "Send Messages");
    ctx.requirePermission(P.EmbedLinks, "Embed Links");
    const c = snap.channels.find((c) => c.id === item.channelId && c.type === 0);
    if (!c) ctx.error(t("Choose a text channel"));
    else if (gate && item === gate) {
      if (
        !has(
          channelPermissions(snap, { roleIds: gate.pending ? [gate.pending] : [] }, c),
          P.ViewChannel | P.ReadMessageHistory,
        )
      )
        ctx.error(t("Unverified members can't read the verification panel"));
      if (
        !has(
          channelPermissions(snap, { userId: snap.bot.userId, roleIds: snap.bot.roleIds ?? [] }, c),
          P.ViewChannel | P.SendMessages | P.EmbedLinks,
        )
      )
        ctx.error(t("The bot can't post in this channel"));
    }
  }
  if (old?.messageId && old.channelId !== panel?.channelId)
    steps.push({ op: "delete_panel_message", channelId: old.channelId, messageId: old.messageId, panelKey: old.key });
  if (panel) {
    if (panel.roleIds.length > roleLimit(panel.style)) ctx.error(t("There can be up to 5 buttons"));
    const base = { panelKey: panel.key, channelId: panel.channelId, body: panelBody(panel, snap) };
    if (old?.messageId && old.channelId === panel.channelId) {
      panel.messageId = old.messageId;
      if (stableStringify(panel) !== stableStringify(old))
        steps.push({ ...base, op: "update_panel", messageId: old.messageId });
    } else steps.push({ ...base, op: "post_panel" });
  }
  if (stableStringify(next) !== stableStringify(current)) {
    const summary = describeChanges("community", current, next, snap);
    steps.push({ op: "set_module_config", module: "community", config: next, summary });
  }
  return { guildId: snap.guild.id, issues: ctx.issues, steps };
}

export async function changeCommunityRole(ctx: Ctx, guild: string, user: string, role: string, toggle: boolean) {
  const gate = (await readCommunity(ctx, guild))?.verification;
  if (gate && (gate.verified === role || gate.pending === role)) throw new Error("Reserved role");
  return assignRole(ctx, guild, user, role, toggle);
}
export async function assignRole(ctx: Ctx, guild: string, user: string, role: string, toggle = false) {
  const snap = await fetchAccessSnapshot(ctx.rest, guild);
  if ((await staffRoles(ctx, guild)).has(role) || !canAssign(new PlanContext(snap), role))
    throw new Error("Role not available");
  const path = Routes.guildMemberRole(guild, user, role);
  if (toggle && ((await ctx.rest.get(Routes.guildMember(guild, user))) as APIGuildMember).roles.includes(role)) {
    await ctx.rest.delete(path);
    return false;
  }
  await ctx.rest.put(path);
  return true;
}
