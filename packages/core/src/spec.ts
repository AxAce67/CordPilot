import { z } from "zod";
import { PermissionNameSchema } from "./permissions";

const ColorSchema = z
  .union([z.number().int().min(0).max(0xffffff), z.string().regex(/^#?[0-9a-fA-F]{6}$/)])
  .describe('Role color as "#RRGGBB" or an integer');

const IdSchema = z.string().regex(/^\d{17,20}$/);

const OverwriteSpecSchema = z.object({
  target: z
    .string()
    .min(1)
    .describe(
      'Role name, role ID, "@everyone", or "member:<user ID>". Empty allow/deny on a member removes their overwrite',
    ),
  allow: z.array(PermissionNameSchema).default([]),
  deny: z.array(PermissionNameSchema).default([]),
});

const ChannelTypeSchema = z.enum(["text", "voice", "announcement", "forum", "stage"]);

const ForumTagSchema = z.object({
  name: z.string().min(1).max(20),
  emoji: z.string().optional().describe("Unicode emoji"),
  moderated: z.boolean().optional().describe("Only moderators can apply it"),
});

const ChannelSpecSchema = z.object({
  id: IdSchema.optional().describe("Existing channel ID. Matches that exact channel; a different `name` renames it"),
  name: z.string().min(1).max(100),
  type: ChannelTypeSchema.default("text").describe("text and announcement can be converted into each other via `id`"),
  topic: z.string().max(1024).optional().describe("text/announcement/forum"),
  nsfw: z.boolean().optional(),
  slowmode: z.number().int().min(0).max(21600).optional().describe("Seconds. text/forum/voice/stage"),
  bitrate: z.number().int().min(8000).max(384000).optional().describe("voice/stage"),
  userLimit: z.number().int().min(0).max(99).optional().describe("voice/stage. 0 = unlimited"),
  region: z.string().nullable().optional().describe("voice/stage RTC region, null = automatic"),
  videoQuality: z.enum(["auto", "full"]).optional().describe("voice/stage"),
  threadArchive: z
    .union([z.literal(60), z.literal(1440), z.literal(4320), z.literal(10080)])
    .optional()
    .describe("Default thread auto-archive minutes. text/announcement/forum"),
  threadSlowmode: z
    .number()
    .int()
    .min(0)
    .max(21600)
    .optional()
    .describe("Default slowmode for new threads. text/forum"),
  tags: z.array(ForumTagSchema).max(20).optional().describe("forum. Full list"),
  defaultReaction: z.string().nullable().optional().describe("forum. Unicode emoji, null = none"),
  sortOrder: z.enum(["activity", "created"]).optional().describe("forum"),
  layout: z.enum(["list", "gallery"]).optional().describe("forum"),
  requireTag: z.boolean().optional().describe("forum"),
  syncPermissions: z.boolean().optional().describe("true = use exactly the category's overwrites"),
  overwrites: z.array(OverwriteSpecSchema).optional(),
});

const CategorySpecSchema = z.object({
  id: IdSchema.optional().describe("Existing category ID. Matches that exact category; a different `name` renames it"),
  name: z.string().min(1).max(100),
  overwrites: z.array(OverwriteSpecSchema).optional(),
  channels: z.array(ChannelSpecSchema).default([]).describe("Listed order becomes the display order"),
});

const RoleSpecSchema = z.object({
  id: IdSchema.optional().describe("Existing role ID. Matches that exact role; a different `name` renames it"),
  name: z.string().min(1).max(100),
  color: ColorSchema.optional(),
  hoist: z.boolean().optional().describe("Display separately in the member list"),
  mentionable: z.boolean().optional(),
  icon: z
    .string()
    .nullable()
    .optional()
    .describe("Unicode emoji shown next to names (needs boost level 2), null = none"),
  permissions: z.array(PermissionNameSchema).optional().describe("Full list; replaces existing permissions"),
});

const ChannelRefSchema = z
  .string()
  .nullable()
  .describe("Channel name or ID (may be one created by this spec), null = none");

const GuildSpecSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(120).nullable().optional().describe("Community servers only"),
  verificationLevel: z.enum(["none", "low", "medium", "high", "highest"]).optional(),
  notifications: z.enum(["all", "mentions"]).optional().describe("Default notification setting"),
  contentFilter: z.enum(["off", "no_role", "everyone"]).optional().describe("Explicit media filter"),
  afkChannel: ChannelRefSchema.optional().describe("Voice channel name or ID, null = none"),
  afkTimeout: z.union([z.literal(60), z.literal(300), z.literal(900), z.literal(1800), z.literal(3600)]).optional(),
  systemChannel: ChannelRefSchema.optional(),
  systemMessages: z
    .object({ join: z.boolean(), boost: z.boolean(), setupTips: z.boolean(), joinReplies: z.boolean() })
    .partial()
    .optional()
    .describe("Which system messages to show"),
  community: z
    .boolean()
    .optional()
    .describe("Enable Community (needs rules/public updates channels, verification >= low, filter everyone)"),
  rulesChannel: ChannelRefSchema.optional().describe("Community servers only"),
  publicUpdatesChannel: ChannelRefSchema.optional().describe("Community servers only"),
  safetyAlertsChannel: ChannelRefSchema.optional().describe("Community servers only"),
  locale: z.string().optional().describe('Community servers only, e.g. "ja", "en-US"'),
  boostProgressBar: z.boolean().optional(),
  invitesPaused: z.boolean().optional().describe("Pause all invites"),
  widget: z
    .object({
      enabled: z.boolean().optional(),
      channel: ChannelRefSchema.optional().describe("Channel the widget invites to"),
    })
    .optional()
    .describe("Server widget"),
});

const EmojiSpecSchema = z.object({
  id: IdSchema.optional().describe("Existing emoji ID; a different `name` renames it"),
  name: z.string().regex(/^\w{2,32}$/),
  image: z
    .string()
    .optional()
    .describe("https image URL (png/jpeg/gif/webp, max 256KB). Required to create; ignored for existing emojis"),
  roles: z.array(z.string()).optional().describe("Only these roles can use it (names or IDs); [] = everyone"),
});

const StickerSpecSchema = z.object({
  id: IdSchema.optional().describe("Existing sticker ID; a different `name` renames it"),
  name: z.string().min(2).max(30),
  description: z.string().max(100).optional(),
  emoji: z.string().describe("Related Unicode emoji (used for suggestions)"),
  image: z
    .string()
    .optional()
    .describe("https PNG/APNG/GIF URL, max 512KB. Required to create; ignored for existing stickers"),
});

const SoundSpecSchema = z.object({
  id: IdSchema.optional().describe("Existing sound ID; a different `name` renames it"),
  name: z.string().min(2).max(32),
  sound: z
    .string()
    .optional()
    .describe("https MP3/OGG URL, max 512KB and about 5 seconds. Required to create; ignored for existing sounds"),
  volume: z.number().min(0).max(1).optional(),
  emoji: z.string().nullable().optional().describe("Unicode emoji, null = none"),
});

const AutoModTriggerSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("keyword"),
    keywords: z.array(z.string()).default([]),
    regex: z.array(z.string()).default([]),
    allow: z.array(z.string()).default([]),
  }),
  z.object({ type: z.literal("spam") }),
  z.object({
    type: z.literal("preset"),
    presets: z.array(z.enum(["profanity", "sexual_content", "slurs"])).min(1),
    allow: z.array(z.string()).default([]),
  }),
  z.object({
    type: z.literal("mention_spam"),
    limit: z.number().int().min(1).max(50),
    raidProtection: z.boolean().default(false),
  }),
  z.object({
    type: z.literal("member_profile"),
    keywords: z.array(z.string()).default([]),
    regex: z.array(z.string()).default([]),
    allow: z.array(z.string()).default([]),
  }),
]);

const AutoModActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("block"), message: z.string().max(150).optional().describe("Shown to the user") }),
  z.object({ type: z.literal("alert"), channel: z.string().describe("Channel name or ID for alerts") }),
  z.object({ type: z.literal("timeout"), seconds: z.number().int().min(1).max(2419200) }),
  z.object({ type: z.literal("block_interaction").describe("member_profile rules only") }),
]);

const AutoModSpecSchema = z.object({
  id: IdSchema.optional(),
  name: z.string().min(1).max(100),
  enabled: z.boolean().default(true),
  trigger: AutoModTriggerSchema,
  actions: z.array(AutoModActionSchema).min(1),
  exemptRoles: z.array(z.string()).default([]).describe("Role names or IDs"),
  exemptChannels: z.array(z.string()).default([]).describe("Channel names or IDs"),
});

const WelcomeScreenSchema = z.object({
  enabled: z.boolean().optional(),
  description: z.string().max(140).nullable().optional(),
  channels: z
    .array(
      z.object({
        channel: z.string().describe("Channel name or ID"),
        description: z.string().min(1).max(42),
        emoji: z.string().optional(),
      }),
    )
    .max(5)
    .default([]),
});

const OnboardingSchema = z.object({
  enabled: z.boolean().default(true),
  mode: z.enum(["default", "advanced"]).default("default"),
  defaultChannels: z.array(z.string()).default([]).describe("Channel names or IDs every new member sees"),
  prompts: z
    .array(
      z.object({
        title: z.string().min(1).max(100),
        type: z.enum(["multiple_choice", "dropdown"]).default("multiple_choice"),
        singleSelect: z.boolean().default(false),
        required: z.boolean().default(false),
        inOnboarding: z.boolean().default(true),
        options: z
          .array(
            z.object({
              title: z.string().min(1).max(50),
              description: z.string().max(100).optional(),
              emoji: z.string().optional().describe("Unicode emoji"),
              roles: z.array(z.string()).default([]).describe("Roles given when chosen (names or IDs)"),
              channels: z.array(z.string()).default([]).describe("Channels shown when chosen (names or IDs)"),
            }),
          )
          .min(1),
      }),
    )
    .default([]),
});

export const ServerSpecSchema = z.object({
  guild: GuildSpecSchema.optional().describe("Server-wide settings"),
  roles: z.array(RoleSpecSchema).default([]).describe("Listed order (top to bottom) becomes the role hierarchy order"),
  categories: z.array(CategorySpecSchema).default([]).describe("Listed order becomes the display order"),
  channels: z.array(ChannelSpecSchema).default([]).describe("Channels outside any category"),
  emojis: z.array(EmojiSpecSchema).default([]),
  stickers: z.array(StickerSpecSchema).default([]),
  soundboard: z.array(SoundSpecSchema).default([]),
  automod: z.array(AutoModSpecSchema).default([]).describe("AutoMod rules, matched by id or name"),
  welcomeScreen: WelcomeScreenSchema.optional().describe("Community servers only. Full replacement"),
  onboarding: OnboardingSchema.optional().describe(
    "Community servers only. Full replacement; prompts are matched by title",
  ),
  delete: z
    .object({
      roles: z.array(z.string()).default([]).describe("Role names or IDs"),
      channels: z.array(z.string()).default([]).describe("Channel/category names or IDs"),
      emojis: z.array(z.string()).default([]).describe("Emoji names or IDs"),
      stickers: z.array(z.string()).default([]).describe("Sticker names or IDs"),
      soundboard: z.array(z.string()).default([]).describe("Sound names or IDs"),
      automod: z.array(z.string()).default([]).describe("AutoMod rule names or IDs"),
    })
    .default({ roles: [], channels: [], emojis: [], stickers: [], soundboard: [], automod: [] }),
});

export type OverwriteSpec = z.infer<typeof OverwriteSpecSchema>;
export type ChannelSpec = z.infer<typeof ChannelSpecSchema>;
export type CategorySpec = z.infer<typeof CategorySpecSchema>;
export type RoleSpec = z.infer<typeof RoleSpecSchema>;
export type ServerSpec = z.infer<typeof ServerSpecSchema>;
export type GuildSpec = z.infer<typeof GuildSpecSchema>;
export type EmojiSpec = z.infer<typeof EmojiSpecSchema>;
export type StickerSpec = z.infer<typeof StickerSpecSchema>;
export type SoundSpec = z.infer<typeof SoundSpecSchema>;
export type AutoModSpec = z.infer<typeof AutoModSpecSchema>;
export type WelcomeScreenSpec = z.infer<typeof WelcomeScreenSchema>;
export type OnboardingSpec = z.infer<typeof OnboardingSchema>;
export type ServerSpecInput = z.input<typeof ServerSpecSchema>;
