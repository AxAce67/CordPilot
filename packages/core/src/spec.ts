import { z } from "zod";
import { PermissionNameSchema } from "./permissions";

const ColorSchema = z
  .union([z.number().int().min(0).max(0xffffff), z.string().regex(/^#?[0-9a-fA-F]{6}$/)])
  .describe('Role color as "#RRGGBB" or an integer');

const IdSchema = z.string().regex(/^\d{17,20}$/);

const OverwriteSpecSchema = z.object({
  target: z.string().min(1).describe('Role name, role ID, or "@everyone"'),
  allow: z.array(PermissionNameSchema).default([]),
  deny: z.array(PermissionNameSchema).default([]),
});

const ChannelTypeSchema = z.enum(["text", "voice", "announcement", "forum", "stage"]);

const ChannelSpecSchema = z.object({
  id: IdSchema.optional().describe("Existing channel ID. Matches that exact channel; a different `name` renames it"),
  name: z.string().min(1).max(100),
  type: ChannelTypeSchema.default("text"),
  topic: z.string().max(1024).optional().describe("text/announcement/forum only"),
  nsfw: z.boolean().optional(),
  slowmode: z.number().int().min(0).max(21600).optional().describe("Seconds"),
  overwrites: z.array(OverwriteSpecSchema).optional(),
});

const CategorySpecSchema = z.object({
  id: IdSchema.optional().describe("Existing category ID. Matches that exact category; a different `name` renames it"),
  name: z.string().min(1).max(100),
  overwrites: z.array(OverwriteSpecSchema).optional(),
  channels: z.array(ChannelSpecSchema).default([]),
});

const RoleSpecSchema = z.object({
  id: IdSchema.optional().describe("Existing role ID. Matches that exact role; a different `name` renames it"),
  name: z.string().min(1).max(100),
  color: ColorSchema.optional(),
  hoist: z.boolean().optional().describe("Display separately in the member list"),
  mentionable: z.boolean().optional(),
  permissions: z.array(PermissionNameSchema).optional().describe("Full list; replaces existing permissions"),
});

export const ServerSpecSchema = z.object({
  roles: z.array(RoleSpecSchema).default([]),
  categories: z.array(CategorySpecSchema).default([]),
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
export type ServerSpecInput = z.input<typeof ServerSpecSchema>;
