import { t } from "../i18n";
import { PermissionFlagsBits, type APIAutoModerationRule } from "discord-api-types/v10";
import type { AutoModSpec, ServerSpec } from "../spec";
import { stableStringify } from "../util";
import type { PlanContext } from "./context";
import { resolveChannel, resolveRole } from "./refs";
import type { ApiBody, AutoModActionPlan, ChannelRef, RoleRef, Step } from "./types";

export const TRIGGER_TYPES = { keyword: 1, spam: 3, preset: 4, mention_spam: 5, member_profile: 6 } as const;
export const PRESETS = { profanity: 1, sexual_content: 2, slurs: 3 } as const;
const ACTION_TYPES = { block: 1, alert: 2, timeout: 3, block_interaction: 4 } as const;
const METADATA_KEYS: Record<number, string[]> = {
  1: ["keyword_filter", "regex_patterns", "allow_list"],
  3: [],
  4: ["presets", "allow_list"],
  5: ["mention_total_limit", "mention_raid_protection_enabled"],
  6: ["keyword_filter", "regex_patterns", "allow_list"],
};

function triggerMetadata(t: AutoModSpec["trigger"]): ApiBody {
  switch (t.type) {
    case "keyword":
    case "member_profile":
      return { keyword_filter: t.keywords, regex_patterns: t.regex, allow_list: t.allow };
    case "spam":
      return {};
    case "preset":
      return { presets: t.presets.map((p) => PRESETS[p]), allow_list: t.allow };
    case "mention_spam":
      return { mention_total_limit: t.limit, mention_raid_protection_enabled: t.raidProtection };
  }
}

const pick = (type: number, metadata: Record<string, unknown> = {}) =>
  Object.fromEntries(
    METADATA_KEYS[type]!.map((k) => [
      k,
      metadata[k] ?? (k.endsWith("_enabled") ? false : k === "mention_total_limit" ? 0 : []),
    ]),
  );

const actionMetadata = (a: { type: number; metadata?: Record<string, unknown> }) =>
  a.type === 1
    ? { custom_message: a.metadata?.custom_message || null }
    : a.type === 3
      ? { duration_seconds: a.metadata?.duration_seconds }
      : {};

function canonicalRule(
  r: Pick<
    APIAutoModerationRule,
    | "name"
    | "event_type"
    | "trigger_type"
    | "trigger_metadata"
    | "actions"
    | "enabled"
    | "exempt_roles"
    | "exempt_channels"
  >,
) {
  return {
    name: r.name,
    event_type: r.event_type,
    trigger_metadata: pick(r.trigger_type, r.trigger_metadata as Record<string, unknown>),
    actions: r.actions.map((a) => ({
      type: a.type,
      ...actionMetadata(a as never),
      ...(a.type === 2 ? { channel_id: a.metadata?.channel_id } : {}),
    })),
    enabled: r.enabled,
    exempt_roles: [...r.exempt_roles].sort(),
    exempt_channels: [...r.exempt_channels].sort(),
  };
}

export function planAutoMod(
  ctx: PlanContext,
  rules: AutoModSpec[],
  del: ServerSpec["delete"],
  created: Step[],
): Step[] {
  const { snap } = ctx;
  if (!rules.length && !del.automod.length) return [];
  if (snap.automod === null) {
    ctx.error(t("Can't read the AutoMod rules. The bot needs the Manage Server permission"));
    return [];
  }
  const current = snap.automod;
  const steps: Step[] = [];
  const seen = new Set<string>();

  for (const r of rules) {
    const label = t('AutoMod "{name}"', { name: r.name });
    const existing = ctx.unique(
      current.filter((x) => (r.id ? x.id === r.id : x.name === r.name)),
      label,
    );
    if (existing === null) continue;
    if (r.id && !existing) {
      ctx.error(t("{label} (ID {id}) was not found", { label, id: r.id }));
      continue;
    }
    if (seen.has(existing?.id ?? r.name)) {
      ctx.error(t("{label} is defined more than once", { label }));
      continue;
    }
    seen.add(existing?.id ?? r.name);

    const triggerType = TRIGGER_TYPES[r.trigger.type];
    if (existing && existing.trigger_type !== triggerType) {
      ctx.error(
        t("{label}: the trigger of an existing rule can't be changed. Delete it and create a new one", { label }),
      );
      continue;
    }
    const actions: AutoModActionPlan[] = r.actions.map((a) => {
      const type = ACTION_TYPES[a.type];
      if (a.type === "block") return { type, metadata: { custom_message: a.message ?? null } };
      if (a.type === "timeout") return { type, metadata: { duration_seconds: a.seconds } };
      if (a.type === "alert")
        return { type, metadata: {}, channel: resolveChannel(ctx, a.channel, [0, 5], created, label) };
      return { type, metadata: {} };
    });
    const exemptRoles = r.exemptRoles.flatMap((x) => resolveRole(ctx, x, label) ?? []);
    const exemptChannels = r.exemptChannels.flatMap((x) => resolveChannel(ctx, x, undefined, created, label) ?? []);
    const body: ApiBody = {
      name: r.name,
      event_type: r.trigger.type === "member_profile" ? 2 : 1,
      trigger_metadata: triggerMetadata(r.trigger),
      enabled: r.enabled,
    };

    if (existing) {
      const ids = <T extends RoleRef | ChannelRef>(refs: T[]) =>
        refs.every((x) => x.kind === "role" || x.kind === "existing")
          ? refs.map((x) => (x as { id: string }).id)
          : undefined;
      const roles = ids(exemptRoles);
      const channels = ids(exemptChannels);
      const alertIds = actions.map((a) =>
        a.channel === undefined ? null : a.channel.kind === "existing" ? a.channel.id : undefined,
      );
      const resolvable = roles && channels && !alertIds.includes(undefined);
      const desired =
        resolvable &&
        canonicalRule({
          ...(body as { name: string; event_type: number; enabled: boolean }),
          trigger_type: triggerType,
          trigger_metadata: body.trigger_metadata as never,
          actions: actions.map((a, i) => ({
            type: a.type,
            metadata: { ...a.metadata, ...(alertIds[i] ? { channel_id: alertIds[i] } : {}) },
          })) as never,
          exempt_roles: roles,
          exempt_channels: channels,
        });
      if (desired && stableStringify(desired) === stableStringify(canonicalRule(existing))) continue;
      steps.push({
        op: "update_automod",
        ruleId: existing.id,
        name: existing.name,
        body,
        actions,
        exemptRoles,
        exemptChannels,
      });
    } else {
      steps.push({
        op: "create_automod",
        name: r.name,
        body: { ...body, trigger_type: triggerType },
        actions,
        exemptRoles,
        exemptChannels,
      });
    }
  }

  for (const ref of del.automod) {
    const rule = ctx.unique(
      current.filter((x) => x.id === ref || x.name === ref),
      t('AutoMod to delete "{ref}"', { ref }),
    );
    if (rule === undefined) ctx.warn(t('The AutoMod to delete "{ref}" was not found, so it is skipped', { ref }));
    else if (rule) steps.push({ op: "delete_automod", ruleId: rule.id, name: rule.name });
  }
  if (steps.length) ctx.requirePermission(PermissionFlagsBits.ManageGuild, "Manage Server (ManageGuild)");
  return steps;
}
