import { type Key } from "./i18n";
import { ChannelType as T, type APIGuildForumTag } from "discord-api-types/v10";
import { stableStringify } from "./util";

export type RawChannel = Record<string, unknown>;

interface ChannelAttr {
  key: string;
  api: string;
  label: Key;
  types: readonly number[];
  empty: unknown;
  fromApi?: (raw: RawChannel) => unknown;
  toApi?: (value: unknown, raw: RawChannel) => unknown;
  canon?: (value: unknown) => unknown;
  afterCreate?: boolean;
}

const TEXT_LIKE = [T.GuildText, T.GuildAnnouncement, T.GuildForum];
const VOICE_LIKE = [T.GuildVoice, T.GuildStageVoice];
const REQUIRE_TAG = 1 << 4;

interface TagSpec {
  name: string;
  emoji?: string;
  moderated?: boolean;
}
const canonTag = (t: TagSpec) => ({
  name: t.name,
  ...(t.emoji ? { emoji: t.emoji } : {}),
  ...(t.moderated ? { moderated: true } : {}),
});

export const CHANNEL_ATTRS: readonly ChannelAttr[] = [
  { key: "topic", api: "topic", label: "Topic", types: TEXT_LIKE, empty: "" },
  { key: "nsfw", api: "nsfw", label: "NSFW", types: [...TEXT_LIKE, ...VOICE_LIKE], empty: false },
  {
    key: "slowmode",
    api: "rate_limit_per_user",
    label: "Slowmode (seconds)",
    types: [T.GuildText, T.GuildForum, ...VOICE_LIKE],
    empty: 0,
  },
  { key: "bitrate", api: "bitrate", label: "Bitrate", types: VOICE_LIKE, empty: 64000 },
  { key: "userLimit", api: "user_limit", label: "User limit", types: VOICE_LIKE, empty: 0 },
  { key: "region", api: "rtc_region", label: "Region", types: VOICE_LIKE, empty: null },
  {
    key: "videoQuality",
    api: "video_quality_mode",
    label: "Video quality",
    types: VOICE_LIKE,
    empty: "auto",
    fromApi: (r) => (r.video_quality_mode === 2 ? "full" : "auto"),
    toApi: (v) => (v === "full" ? 2 : 1),
  },
  {
    key: "threadArchive",
    api: "default_auto_archive_duration",
    label: "Thread auto-archive (minutes)",
    types: TEXT_LIKE,
    empty: 4320,
  },
  {
    key: "threadSlowmode",
    api: "default_thread_rate_limit_per_user",
    label: "Thread slowmode (seconds)",
    types: [T.GuildText, T.GuildForum],
    empty: 0,
  },
  {
    key: "tags",
    api: "available_tags",
    label: "Tags",
    types: [T.GuildForum],
    empty: [],
    fromApi: (r) =>
      ((r.available_tags as APIGuildForumTag[] | undefined) ?? []).map((t) =>
        canonTag({ name: t.name, emoji: t.emoji_name ?? undefined, moderated: t.moderated }),
      ),
    toApi: (v, r) => {
      const current = (r.available_tags as APIGuildForumTag[] | undefined) ?? [];
      return (v as TagSpec[]).map((t) => ({
        id: current.find((c) => c.name === t.name)?.id,
        name: t.name,
        emoji_name: t.emoji ?? null,
        emoji_id: null,
        moderated: t.moderated ?? false,
      }));
    },
    canon: (v) => (v as TagSpec[]).map(canonTag),
  },
  {
    key: "defaultReaction",
    api: "default_reaction_emoji",
    label: "Default reaction",
    types: [T.GuildForum],
    empty: null,
    fromApi: (r) => (r.default_reaction_emoji as { emoji_name: string | null } | null | undefined)?.emoji_name ?? null,
    toApi: (v) => (v ? { emoji_name: v, emoji_id: null } : null),
  },
  {
    key: "sortOrder",
    api: "default_sort_order",
    label: "Sort order",
    types: [T.GuildForum],
    empty: "activity",
    fromApi: (r) => (r.default_sort_order === 1 ? "created" : "activity"),
    toApi: (v) => (v === "created" ? 1 : 0),
  },
  {
    key: "layout",
    api: "default_forum_layout",
    label: "Layout",
    types: [T.GuildForum],
    empty: "list",
    fromApi: (r) => (r.default_forum_layout === 2 ? "gallery" : "list"),
    toApi: (v) => (v === "gallery" ? 2 : 1),
  },
  {
    key: "requireTag",
    api: "flags",
    label: "Tag required",
    types: [T.GuildForum],
    empty: false,
    afterCreate: true,
    fromApi: (r) => (Number(r.flags ?? 0) & REQUIRE_TAG) !== 0,
    toApi: (v, r) => (v ? Number(r.flags ?? 0) | REQUIRE_TAG : Number(r.flags ?? 0) & ~REQUIRE_TAG),
  },
];

export const CHANNEL_API_KEYS = [...new Set(CHANNEL_ATTRS.map((a) => a.api))];

// Discord ignores these on channel creation, so they are sent in a follow-up update.
export const AFTER_CREATE_KEYS = new Set(CHANNEL_ATTRS.filter((a) => a.afterCreate).map((a) => a.api));

export function currentValue(attr: ChannelAttr, raw: RawChannel): unknown {
  return attr.fromApi ? attr.fromApi(raw) : (raw[attr.api] ?? attr.empty);
}

export function sameValue(attr: ChannelAttr, specValue: unknown, raw: RawChannel): boolean {
  const want = attr.canon ? attr.canon(specValue) : specValue;
  return stableStringify(want) === stableStringify(currentValue(attr, raw));
}
