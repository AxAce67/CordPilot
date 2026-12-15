import { z } from "zod";

const id = z.string().regex(/^\d{17,20}$/);
const url = z
  .url({ protocol: /^https$/ })
  .max(2048)
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const u = new URL(value);
    return !u.username && !u.password && !/\/webhooks\//i.test(u.pathname);
  });
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const time = z.iso.datetime({ offset: true });
const label = z.string().trim().min(1).max(80);
const image = z.object({ url });
const embed = z
  .object({
    title: z.string().max(256).optional(),
    url: url.optional(),
    description: z.string().max(4096).optional(),
    color: color.optional(),
    author: z
      .object({ name: z.string().trim().min(1).max(256), url: url.optional(), icon_url: url.optional() })
      .optional(),
    thumbnail: image.optional(),
    image: image.optional(),
    timestamp: time.optional(),
    footer: z.object({ text: z.string().trim().min(1).max(2048), icon_url: url.optional() }).optional(),
    fields: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(256),
          value: z.string().trim().min(1).max(1024),
          inline: z.boolean().optional(),
        }),
      )
      .max(25)
      .optional(),
  })
  .strict();
const control = z.discriminatedUnion("type", [
  z.object({ type: z.literal("link"), label, url }),
  z.object({ type: z.enum(["role", "agree"]), label, role: id }),
  z.object({ type: z.literal("menu"), label, roles: z.array(id).min(1).max(25) }),
  z.object({
    type: z.literal("ticket"),
    label,
    panel: z.string().regex(/^[a-z0-9_-]{1,32}$/),
    ticket: z.string().regex(/^[a-z0-9_-]{1,32}$/),
  }),
]);
export const fileLimit = 8 * 1024 * 1024;
export const MessageSchema = z
  .object({
    channel: id,
    content: z.string().max(2000).optional(),
    embeds: z.array(embed).max(10).optional(),
    controls: z.array(control).max(5).optional(),
    mentions: z.boolean().optional(),
    sections: z
      .array(z.string().trim().min(1).max(4000))
      .min(1)
      .max(8)
      .optional()
      .describe("Components V2 text blocks, separated by dividers. Omit content and embeds."),
    accent: color.optional(),
    files: z
      .array(
        z.object({
          name: z.string().regex(/^[^/\\\x00-\x1f"]{1,120}$/),
          data: z.string().min(4).max(11200000).base64(),
        }),
      )
      .max(10)
      .optional(),
    sender: z
      .object({ username: label, avatar_url: url.optional() })
      .optional()
      .describe("Custom identity via a CordPilot webhook. No webhook credentials."),
    at: time.optional().describe("ISO 8601 with timezone for scheduled sends"),
    repeat: z.enum(["daily", "weekly"]).optional(),
    edit: id.optional().describe("Replace an earlier dashboard bot post by message ID"),
  })
  .strict()
  .superRefine((v, ctx) => {
    const error = (key: string, message: string) => ctx.addIssue({ code: "custom", path: [key], message });
    const embeds = v.embeds ?? [],
      files = v.files ?? [],
      buttons = v.controls ?? [];
    if (!v.content?.trim() && !embeds.length && !files.length && !v.sections && !buttons.length)
      error("content", "Empty message");
    if (
      embeds.some(
        (e) =>
          !e.title?.trim() &&
          !e.description?.trim() &&
          !e.image &&
          !e.thumbnail &&
          !e.author &&
          !e.footer &&
          !e.fields?.length,
      )
    )
      error("embeds", "Empty embed");
    if (embedLength(embeds) > 6000) error("embeds", "6000");
    if (
      files.reduce(
        (n, f) => n + (f.data.length / 4) * 3 - (f.data.endsWith("==") ? 2 : f.data.endsWith("=") ? 1 : 0),
        0,
      ) > fileLimit
    )
      error("files", "8 MiB");
    if (v.sections && (v.content || embeds.length || files.length || v.sections.join("").length > 4000))
      error("sections", "V2");
    if (v.sender && buttons.some((b) => b.type !== "link")) error("sender", "Bot only");
    if (v.edit && (v.at || v.sender || v.repeat)) error("edit", "Immediate bot edits only");
    if (v.repeat && !v.at) error("at", "Required");
    if (buttons.some((b) => b.type === "menu" && new Set(b.roles).size !== b.roles.length))
      error("controls", "Duplicate role");
    if (/\/webhooks\/\d+\//i.test(JSON.stringify({ ...v, files: undefined }))) error("content", "Webhook");
  });

export type Publication = z.infer<typeof MessageSchema>;
export type RichEmbed = z.infer<typeof embed>;
export type Control = z.infer<typeof control>;

export function embedLength(embeds: RichEmbed[]) {
  return embeds.reduce(
    (n, e) =>
      n +
      (e.author?.name.length ?? 0) +
      (e.title?.length ?? 0) +
      (e.description?.length ?? 0) +
      (e.footer?.text.length ?? 0) +
      (e.fields ?? []).reduce((sum, f) => sum + f.name.length + f.value.length, 0),
    0,
  );
}
