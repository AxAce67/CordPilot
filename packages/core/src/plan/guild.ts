import { t } from "../i18n";
import { ChannelType, PermissionFlagsBits } from "discord-api-types/v10";
import { GUILD_ATTRS, SYSTEM_MESSAGE_BITS, type ChannelSlot } from "../guild-attrs";
import type { GuildSpec } from "../spec";
import type { PlanContext } from "./context";
import { resolveChannel } from "./refs";
import type { ApiBody, ChannelRef, Step } from "./types";

const SLOT_TYPES: Record<ChannelSlot, number[]> = {
  text: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
  voice: [ChannelType.GuildVoice],
};

export function planWidget(ctx: PlanContext, spec: GuildSpec | undefined, created: Step[]): Step | undefined {
  const w = spec?.widget;
  if (!w) return undefined;
  const { widget } = ctx.snap;
  const step: Step = { op: "update_widget" };
  if (w.enabled !== undefined && w.enabled !== widget.enabled) step.enabled = w.enabled;
  if (w.channel !== undefined) {
    const ref =
      w.channel === null ? null : resolveChannel(ctx, w.channel, undefined, created, t("Invite channel of the widget"));
    const current = widget.channelId;
    if (ref === null ? current !== null : ref && !(ref.kind === "existing" && ref.id === current))
      step.channel = ref ?? null;
  }
  if (step.enabled === undefined && step.channel === undefined) return undefined;
  ctx.requirePermission(PermissionFlagsBits.ManageGuild, "Manage Server (ManageGuild)");
  return step;
}

export function planGuild(ctx: PlanContext, spec: GuildSpec | undefined, created: Step[]): Step | undefined {
  if (!spec) return undefined;
  const { raw, features } = ctx.snap.guild;
  const body: ApiBody = {};
  const channels: Record<string, ChannelRef | null> = {};
  const hasCommunity = features.includes("COMMUNITY");
  const community = spec.community ?? hasCommunity;

  for (const attr of GUILD_ATTRS) {
    const value = spec[attr.key as keyof GuildSpec];
    if (value === undefined) continue;
    if (attr.communityOnly && !community) {
      ctx.error(t('"{label}" needs a Community server', { label: t(attr.label) }));
      continue;
    }
    if (attr.channel) {
      if (value === null) {
        if (raw[attr.api] !== null) channels[attr.api] = null;
        continue;
      }
      const ref = resolveChannel(ctx, value as string, SLOT_TYPES[attr.channel], created, t(attr.label));
      if (ref && !(ref.kind === "existing" && ref.id === raw[attr.api])) channels[attr.api] = ref;
      continue;
    }
    const apiValue = attr.values ? attr.values.indexOf(value as string) : value;
    if ((raw[attr.api] ?? null) !== apiValue) body[attr.api] = apiValue;
  }

  if (spec.systemMessages) {
    const before = Number(raw.system_channel_flags ?? 0);
    let flags = before;
    for (const [key, show] of Object.entries(spec.systemMessages)) {
      const bit = SYSTEM_MESSAGE_BITS[key as keyof typeof SYSTEM_MESSAGE_BITS];
      flags = show ? flags & ~bit : flags | bit;
    }
    if (flags !== before) body.system_channel_flags = flags;
  }

  const toggles: [boolean | undefined, string][] = [
    [spec.community, "COMMUNITY"],
    [spec.invitesPaused, "INVITES_DISABLED"],
  ];
  let nextFeatures = features;
  for (const [want, feature] of toggles) {
    if (want === undefined || want === features.includes(feature)) continue;
    nextFeatures = want ? [...nextFeatures, feature] : nextFeatures.filter((f) => f !== feature);
  }
  if (nextFeatures !== features) body.features = nextFeatures;

  if (spec.community && !hasCommunity) {
    const effective = (api: string) => (api in channels ? channels[api] : raw[api]);
    const level = (body.verification_level ?? raw.verification_level) as number;
    const filter = (body.explicit_content_filter ?? raw.explicit_content_filter) as number;
    const missing = [
      !effective("rules_channel_id") && t("Rules channel"),
      !effective("public_updates_channel_id") && t("Community updates channel"),
      level < 1 && t("verification level low or higher"),
      filter !== 2 && t("explicit media filter everyone"),
    ].filter(Boolean);
    if (missing.length) ctx.error(t("Turning on Community also needs: {missing}", { missing: missing.join(", ") }));
  }

  if (Object.keys(body).length === 0 && Object.keys(channels).length === 0) return undefined;
  ctx.requirePermission(PermissionFlagsBits.ManageGuild, "Manage Server (ManageGuild)");
  return { op: "update_guild", body, channels };
}
