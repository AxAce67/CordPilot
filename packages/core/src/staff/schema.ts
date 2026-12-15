import { z } from "zod";
export const categories = [
  "message",
  "member",
  "voice",
  "role",
  "channel",
  "moderation",
  "security",
  "server",
] as const;
export type Category = (typeof categories)[number];
const id = z.string().regex(/^\d{17,20}$/);
const text = z
  .string()
  .trim()
  .min(1)
  .max(400)
  .refine((s) => !/\/webhooks\/\d+\//i.test(s));
const threshold = z.object({
  points: z.number().int().min(1).max(10000),
  action: z.enum(["dm", "timeout", "review"]),
  minutes: z.number().int().min(1).max(40320),
});
const destination = z.object({
  category: z.enum(categories),
  channel: id.optional(),
  title: z.string().trim().min(1).max(100),
  color: z.string().regex(/^#[a-f\d]{6}$/i),
  days: z.number().int().min(1).max(365),
});
function unique<T>(values: T[]) {
  return new Set(values).size === values.length;
}
export const settings = z
  .object({
    logs: z
      .array(destination)
      .max(8)
      .refine((rows) => unique(rows.map((r) => r.category))),
    content: z.boolean(),
    excludeUsers: z.array(id).max(100),
    excludeChannels: z.array(id).max(100),
    excludeRoles: z.array(id).max(100),
    automatic: z.boolean(),
    expiry: z.number().int().min(0).max(3650),
    thresholds: z
      .array(threshold)
      .max(12)
      .refine((rows) => unique(rows.map((r) => r.points))),
  })
  .strict();
export type Settings = z.infer<typeof settings>;
export const defaults: Settings = {
  logs: [],
  content: false,
  excludeUsers: [],
  excludeChannels: [],
  excludeRoles: [],
  automatic: false,
  expiry: 30,
  thresholds: [
    { points: 1, action: "dm", minutes: 10 },
    { points: 3, action: "timeout", minutes: 10 },
    { points: 5, action: "timeout", minutes: 1440 },
    { points: 10, action: "review", minutes: 10 },
  ],
};
export const staffChange = z.discriminatedUnion("action", [
  z.object({ action: z.literal("settings"), config: settings, previous: settings }),
  z.object({ action: z.literal("note"), user: id, reason: text }),
  z.object({
    action: z.literal("warn"),
    user: id,
    reason: text,
    points: z.number().int().min(1).max(100),
    days: z.number().int().min(0).max(3650).optional(),
    dm: z.boolean(),
  }),
  z.object({ action: z.literal("revoke"), user: id, caseId: z.uuid() }),
]);
export type Entry = Exclude<z.infer<typeof staffChange>, { action: "settings" }>;
export type CaseStep = {
  op: "staff_case";
  entry: Entry;
  total: number;
  days: number;
  dm: boolean;
  review: boolean;
  version: string;
};
