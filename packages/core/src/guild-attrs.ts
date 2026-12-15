export type ChannelSlot = "text" | "voice";

interface GuildAttr {
  key: string;
  api: string;
  label: string;
  channel?: ChannelSlot;
  values?: readonly string[];
  communityOnly?: boolean;
}

export const GUILD_ATTRS: readonly GuildAttr[] = [
  { key: "name", api: "name", label: "サーバー名" },
  { key: "description", api: "description", label: "説明", communityOnly: true },
  {
    key: "verificationLevel",
    api: "verification_level",
    label: "認証レベル",
    values: ["none", "low", "medium", "high", "highest"],
  },
  { key: "notifications", api: "default_message_notifications", label: "通知の既定値", values: ["all", "mentions"] },
  {
    key: "contentFilter",
    api: "explicit_content_filter",
    label: "不適切なメディアのフィルター",
    values: ["off", "no_role", "everyone"],
  },
  { key: "afkChannel", api: "afk_channel_id", label: "AFKチャンネル", channel: "voice" },
  { key: "afkTimeout", api: "afk_timeout", label: "AFKまでの秒数" },
  { key: "systemChannel", api: "system_channel_id", label: "システムメッセージのチャンネル", channel: "text" },
  { key: "rulesChannel", api: "rules_channel_id", label: "ルールチャンネル", channel: "text", communityOnly: true },
  {
    key: "publicUpdatesChannel",
    api: "public_updates_channel_id",
    label: "コミュニティ更新チャンネル",
    channel: "text",
    communityOnly: true,
  },
  {
    key: "safetyAlertsChannel",
    api: "safety_alerts_channel_id",
    label: "安全通知チャンネル",
    channel: "text",
    communityOnly: true,
  },
  { key: "locale", api: "preferred_locale", label: "言語", communityOnly: true },
  { key: "boostProgressBar", api: "premium_progress_bar_enabled", label: "ブースト進捗バー" },
];

// Discord stores these as "suppress" bits; the spec uses positive "show" switches.
export const SYSTEM_MESSAGE_BITS = {
  join: 1 << 0,
  boost: 1 << 1,
  setupTips: 1 << 2,
  joinReplies: 1 << 3,
} as const;

export const GUILD_API_KEYS = [...GUILD_ATTRS.map((a) => a.api), "system_channel_flags", "icon", "banner", "splash"];

export function guildValue(attr: GuildAttr, raw: Record<string, unknown>): unknown {
  const v = raw[attr.api] ?? null;
  return attr.values && typeof v === "number" ? attr.values[v] : v;
}

export const systemMessages = (flags: number) =>
  Object.fromEntries(Object.entries(SYSTEM_MESSAGE_BITS).map(([k, bit]) => [k, (flags & bit) === 0])) as Record<
    keyof typeof SYSTEM_MESSAGE_BITS,
    boolean
  >;
