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
    .describe('Role name, role ID, "@everyone", or "member:<user ID>". Empty allow/deny on a member removes their overwrite'),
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
  threadSlowmode: z.number().int().min(0).max(21600).optional().describe("Default slowmode for new threads. text/forum"),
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
  icon: z.string().nullable().optional().describe("Unicode emoji shown next to names (needs boost level 2), null = none"),
  permissions: z.array(PermissionNameSchema).optional().describe("Full list; replaces existing permissions"),
});

const ChannelRefSchema = z.string().nullable().describe("Channel name or ID (may be one created by this spec), null = none");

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
  community: z.boolean().optional().describe("Enable Community (needs rules/public updates channels, verification >= low, filter everyone)"),
  rulesChannel: ChannelRefSchema.optional().describe("Community servers only"),
  publicUpdatesChannel: ChannelRefSchema.optional().describe("Community servers only"),
  safetyAlertsChannel: ChannelRefSchema.optional().describe("Community servers only"),
  locale: z.string().optional().describe('Community servers only, e.g. "ja", "en-US"'),
  boostProgressBar: z.boolean().optional(),
  invitesPaused: z.boolean().optional().describe("Pause all invites"),
});

export const ServerSpecSchema = z.object({
  guild: GuildSpecSchema.optional().describe("Server-wide settings"),
  roles: z.array(RoleSpecSchema).default([]).describe("Listed order (top to bottom) becomes the role hierarchy order"),
  categories: z.array(CategorySpecSchema).default([]).describe("Listed order becomes the display order"),
  channels: z.array(ChannelSpecSchema).default([]).describe("Channels outside any category"),
  delete: z
    .object({
      roles: z.array(z.string()).default([]).describe("Role names or IDs"),
      channels: z.array(z.string()).default([]).describe("Channel/category names or IDs"),
    })
    .default({ roles: [], channels: [] }),
});

export type OverwriteSpec = z.infer<typeof OverwriteSpecSchema>;
export type ChannelSpec = z.infer<typeof ChannelSpecSchema>;
export type CategorySpec = z.infer<typeof CategorySpecSchema>;
export type RoleSpec = z.infer<typeof RoleSpecSchema>;
export type ServerSpec = z.infer<typeof ServerSpecSchema>;
export type GuildSpec = z.infer<typeof GuildSpecSchema>;
export type ServerSpecInput = z.input<typeof ServerSpecSchema>;
