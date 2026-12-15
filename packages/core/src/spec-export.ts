import {
  ChannelType,
  type APIAutoModerationRule,
  type APIAutoModerationRuleTriggerMetadata,
} from "discord-api-types/v10";
import { CHANNEL_ATTRS, currentValue } from "./channel-attrs";
import { GUILD_ATTRS, guildValue, systemMessages } from "./guild-attrs";
import { fromBits } from "./permissions";
import { PRESETS, TRIGGER_TYPES } from "./plan/automod";
import { currentOverwrites, overwritesEqual } from "./plan/overwrites";
import {
  CHANNEL_TYPE_TO_KIND,
  compareRoles,
  type AccessSnapshot,
  type SnapChannel,
  type SnapOverwrite,
  type Snapshot,
} from "./snapshot";
import type { ChannelSpec, GuildSpec, OverwriteSpec, ServerSpecInput } from "./spec";
import { hex, stableStringify } from "./util";

type AutoModSpecInput = NonNullable<ServerSpecInput["automod"]>[number];

function exportGuild(snap: Snapshot): GuildSpec {
  const community = snap.guild.features.includes("COMMUNITY");
  const spec: Record<string, unknown> = {};
  for (const attr of GUILD_ATTRS) {
    if (attr.communityOnly && !community) continue;
    const v = guildValue(attr, snap.guild.raw);
    if (v !== null) spec[attr.key] = v;
  }
  return {
    ...spec,
    systemMessages: systemMessages(Number(snap.guild.raw.system_channel_flags ?? 0)),
    community,
    invitesPaused: snap.guild.features.includes("INVITES_DISABLED"),
    widget: { enabled: snap.widget.enabled, channel: snap.widget.channelId },
  } as GuildSpec;
}

const invert = <T extends Record<string, number>>(m: T) =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<number, keyof T>;
const TRIGGER_NAMES = invert(TRIGGER_TYPES);
const PRESET_NAMES = invert(PRESETS);

function exportAutoMod(rule: APIAutoModerationRule): AutoModSpecInput {
  const md = rule.trigger_metadata as APIAutoModerationRuleTriggerMetadata & {
    mention_raid_protection_enabled?: boolean;
  };
  const type = TRIGGER_NAMES[rule.trigger_type]!;
  const words = { keywords: md.keyword_filter ?? [], regex: md.regex_patterns ?? [], allow: md.allow_list ?? [] };
  const trigger =
    type === "keyword" || type === "member_profile"
      ? { type, ...words }
      : type === "preset"
        ? { type, presets: (md.presets ?? []).map((p) => PRESET_NAMES[p]!), allow: words.allow }
        : type === "mention_spam"
          ? { type, limit: md.mention_total_limit, raidProtection: md.mention_raid_protection_enabled ?? false }
          : { type };
  return {
    id: rule.id,
    name: rule.name,
    enabled: rule.enabled,
    trigger: trigger as AutoModSpecInput["trigger"],
    actions: rule.actions.map((a): AutoModSpecInput["actions"][number] => {
      const m = a.metadata ?? {};
      if (a.type === 1) return { type: "block", ...(m.custom_message ? { message: m.custom_message } : {}) };
      if (a.type === 2) return { type: "alert", channel: m.channel_id! };
      if (a.type === 3) return { type: "timeout", seconds: m.duration_seconds! };
      return { type: "block_interaction" };
    }),
    exemptRoles: rule.exempt_roles,
    exemptChannels: rule.exempt_channels,
  };
}

export function exportStructure(
  snap: AccessSnapshot & Pick<Snapshot, "automod">,
): Pick<ServerSpecInput, "roles" | "categories" | "channels" | "automod"> {
  const roleName = new Map(snap.roles.map((r) => [r.id, r.id === snap.guild.id ? "@everyone" : r.name]));
  const toOverwrites = (list: SnapOverwrite[]): OverwriteSpec[] =>
    list
      .filter((o) => (o.type === 1 || roleName.has(o.id)) && (o.allow !== "0" || o.deny !== "0"))
      .map((o) => ({
        target: o.type === 1 ? `member:${o.id}` : roleName.get(o.id)!,
        allow: fromBits(o.allow),
        deny: fromBits(o.deny),
      }))
      .sort((a, b) => a.target.localeCompare(b.target));
  const channels = [...snap.channels].sort((a, b) => a.position - b.position || (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  const byId = new Map(channels.map((c) => [c.id, c]));

  const toChannel = (c: SnapChannel): ChannelSpec[] => {
    const kind = CHANNEL_TYPE_TO_KIND[c.type];
    if (!kind) return [];
    const spec: Record<string, unknown> = { id: c.id, name: c.name, type: kind };
    for (const attr of CHANNEL_ATTRS) {
      if (!attr.types.includes(c.type)) continue;
      const v = currentValue(attr, c.raw);
      if (stableStringify(v) !== stableStringify(attr.empty)) spec[attr.key] = v;
    }
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    if (parent && overwritesEqual(currentOverwrites(parent), c)) spec.syncPermissions = true;
    else if (toOverwrites(c.overwrites).length) spec.overwrites = toOverwrites(c.overwrites);
    return [spec as ChannelSpec];
  };

  return {
    roles: snap.roles
      .filter((r) => r.id !== snap.guild.id && !r.managed)
      .sort((a, b) => compareRoles(b, a))
      .map((r) => ({
        id: r.id,
        name: r.name,
        ...(r.color ? { color: hex(r.color) } : {}),
        ...(r.hoist ? { hoist: true } : {}),
        ...(r.mentionable ? { mentionable: true } : {}),
        ...(r.unicodeEmoji ? { icon: r.unicodeEmoji } : {}),
        permissions: fromBits(r.permissions),
      })),
    categories: channels
      .filter((c) => c.type === ChannelType.GuildCategory)
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        ...(toOverwrites(cat.overwrites).length ? { overwrites: toOverwrites(cat.overwrites) } : {}),
        channels: channels.filter((c) => c.parentId === cat.id).flatMap(toChannel),
      })),
    channels: channels.filter((c) => c.parentId === null && c.type !== ChannelType.GuildCategory).flatMap(toChannel),
    automod: (snap.automod ?? []).map(exportAutoMod),
  };
}

export function exportSpec(snap: Snapshot): ServerSpecInput {
  return {
    guild: exportGuild(snap),
    ...exportStructure(snap),
    emojis: snap.emojis
      .filter((e) => !e.managed)
      .map((e) => ({ id: e.id, name: e.name, ...(e.roles.length ? { roles: e.roles } : {}) })),
    stickers: snap.stickers.map((st) => ({
      id: st.id,
      name: st.name,
      ...(st.description ? { description: st.description } : {}),
      emoji: st.tags,
    })),
    soundboard: snap.sounds.map((x) => ({ id: x.id, name: x.name, volume: x.volume, emoji: x.emoji })),
    ...(snap.welcomeScreen
      ? {
          welcomeScreen: {
            enabled: snap.guild.features.includes("WELCOME_SCREEN_ENABLED"),
            description: snap.welcomeScreen.description,
            channels: snap.welcomeScreen.welcome_channels.map((c) => ({
              channel: c.channel_id,
              description: c.description,
              ...(c.emoji_name ? { emoji: c.emoji_name } : {}),
            })),
          },
        }
      : {}),
    ...(snap.onboarding
      ? {
          onboarding: {
            enabled: snap.onboarding.enabled,
            mode: snap.onboarding.mode === 1 ? "advanced" : "default",
            defaultChannels: snap.onboarding.default_channel_ids,
            prompts: snap.onboarding.prompts.map((p) => ({
              title: p.title,
              type: p.type === 1 ? "dropdown" : "multiple_choice",
              singleSelect: p.single_select,
              required: p.required,
              inOnboarding: p.in_onboarding,
              options: p.options.map((o) => ({
                title: o.title,
                ...(o.description ? { description: o.description } : {}),
                ...(o.emoji?.name ? { emoji: o.emoji.name } : {}),
                roles: o.role_ids,
                channels: o.channel_ids,
              })),
            })),
          },
        }
      : {}),
  };
}
