import { ChannelType, PermissionFlagsBits } from "discord-api-types/v10";
import { GUILD_ATTRS, SYSTEM_MESSAGE_BITS, type ChannelSlot } from "../guild-attrs";
import type { GuildSpec } from "../spec";
import { normalizeChannelName } from "./channels";
import type { PlanContext } from "./context";
import type { ApiBody, ChannelRef, Step } from "./types";

const SLOT_TYPES: Record<ChannelSlot, number[]> = {
  text: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
  voice: [ChannelType.GuildVoice],
};

function resolveChannel(ctx: PlanContext, ref: string, slot: ChannelSlot, created: Step[], label: string): ChannelRef | undefined {
  const types = SLOT_TYPES[slot];
  const byId = ctx.snap.channels.find((c) => c.id === ref);
  if (byId) {
    if (types.includes(byId.type)) return { kind: "existing", id: byId.id };
    ctx.error(`${label}: 「${byId.name}」はこの設定に使えない種類のチャンネルです`);
    return undefined;
  }
  const matches: (ChannelRef & { id: string })[] = [
    ...ctx.snap.channels
      .filter((c) => types.includes(c.type) && c.name === normalizeChannelName(ref, c.type))
      .map((c) => ({ kind: "existing" as const, id: c.id })),
    ...created.flatMap((s) =>
      s.op === "create_channel" && types.includes(s.type) && s.name === normalizeChannelName(ref, s.type)
        ? [{ kind: "new" as const, ref: s.ref, id: `new:${s.ref}` }]
        : [],
    ),
  ];
  const found = ctx.unique(matches, `${label}「${ref}」`);
  if (found === undefined) ctx.error(`${label}: チャンネル「${ref}」が見つかりません`);
  if (!found) return undefined;
  return found.kind === "existing" ? { kind: "existing", id: found.id } : { kind: "new", ref: found.ref };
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
      ctx.error(`「${attr.label}」はコミュニティサーバーでのみ設定できます`);
      continue;
    }
    if (attr.channel) {
      if (value === null) {
        if (raw[attr.api] !== null) channels[attr.api] = null;
        continue;
      }
      const ref = resolveChannel(ctx, value as string, attr.channel, created, attr.label);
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
      !effective("rules_channel_id") && "ルールチャンネル",
      !effective("public_updates_channel_id") && "コミュニティ更新チャンネル",
      level < 1 && "認証レベル low 以上",
      filter !== 2 && "不適切なメディアのフィルター everyone",
    ].filter(Boolean);
    if (missing.length) ctx.error(`コミュニティを有効にするには次の設定が必要です: ${missing.join("、")}`);
  }

  if (Object.keys(body).length === 0 && Object.keys(channels).length === 0) return undefined;
  ctx.requirePermission(PermissionFlagsBits.ManageGuild, "サーバーの管理 (ManageGuild)");
  return { op: "update_guild", body, channels };
}
