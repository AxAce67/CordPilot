import { currentLang, LANGS, t } from "../i18n";
import { z } from "zod";
const id = z.string().regex(/^\d{17,20}$/);
const text = (n: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(n)
    .refine((s) => !/\/webhooks\/\d+\//i.test(s));
const reply = z.object({
  title: text(150).optional(),
  body: text(1700),
  link: z
    .object({
      label: text(80),
      url: z
        .string()
        .url()
        .max(512)
        .regex(/^https:\/\//i)
        .refine((v) => !v.includes("/webhooks/")),
    })
    .optional(),
});
const color = z.string().regex(/^#[a-f\d]{6}$/i);
const command = z.object({
  name: z
    .string()
    .regex(/^[a-z0-9_-]{1,32}$/)
    .refine((n) => n !== "ticket"),
  description: text(100),
  argument: z.boolean(),
  role: id.optional(),
  channel: id.optional(),
  cooldown: z.number().int().min(0).max(86400),
  reply,
});
const rule = z.object({
  name: text(60),
  enabled: z.boolean(),
  trigger: z.discriminatedUnion("type", [
    z.object({ type: z.literal("join"), hours: z.number().int().min(0).max(8760) }),
    z.object({ type: z.literal("role"), role: id }),
    z.object({ type: z.literal("keyword"), keyword: text(100), channel: id }),
    z.object({ type: z.literal("ticket"), minutes: z.number().int().min(1).max(10080) }),
    z.object({
      type: z.literal("weekly"),
      weekday: z.number().int().min(0).max(6),
      time: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
        .describe("Asia/Tokyo, Sunday=0"),
    }),
  ]),
  action: z.discriminatedUnion("type", [
    z.object({ type: z.literal("review") }),
    z.object({ type: z.literal("post"), channel: id, reply }),
    z.object({ type: z.enum(["dm", "reply"]), reply }),
  ]),
});
export const automation = z
  .object({
    schedule: z.enum(["off", "daily", "weekly"]),
    keep: z.number().int().min(1).max(30),
    rules: z.array(rule).max(25),
    commands: z.array(command).max(25),
    lobbies: z
      .array(
        z.object({
          lobby: id.describe("Voice channel members join to get their own room"),
          name: text(80).describe("{user} is the owner's name"),
          limit: z.number().int().min(0).max(99).describe("0 = unlimited"),
          category: id.optional().describe("Where rooms are created; default: the lobby's category"),
        }),
      )
      .max(5)
      .default([]),
    events: z
      .object({
        channel: id,
        role: id.optional().describe("Role to mention"),
        announce: z.boolean().describe("Post when an event is created"),
        reminders: z.array(z.number().int().min(5).max(10080)).max(3).describe("Minutes before the start"),
      })
      .optional()
      .describe("Announcements and reminders of scheduled events; omit to turn off"),
    profile: z.object({
      nick: text(32).optional(),
      avatar: z
        .string()
        .max(180000)
        .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/)
        .optional(),
      color,
      language: z.enum(LANGS),
      denied: text(250),
      waiting: text(250),
    }),
    workflowsOn: z.boolean(),
    commandsOn: z.boolean(),
    voiceOn: z.boolean(),
  })
  .strict();
export type Automation = z.infer<typeof automation>;
export type Rule = Automation["rules"][number];
export const initial = (): Automation => ({
  schedule: "off",
  keep: 7,
  rules: [],
  commands: [],
  lobbies: [],
  profile: {
    language: currentLang(),
    color: "#555555",
    denied: t("You don't have permission."),
    waiting: t("Please wait a moment and try again."),
  },
  workflowsOn: false,
  commandsOn: false,
  voiceOn: false,
});
export const automationChange = z.object({ config: automation, previous: automation });
export function matchesAge(hours: number, age: number) {
  return hours === 0 || age < hours * 3600000;
}
export function reviewJoin(config: Automation, age: number) {
  return (
    config.workflowsOn &&
    config.rules.some(
      (r) => r.enabled && r.trigger.type === "join" && r.action.type === "review" && matchesAge(r.trigger.hours, age),
    )
  );
}

export function actionsFor(t: Rule["trigger"]["type"]): Rule["action"]["type"][] {
  return t === "join"
    ? ["dm", "post", "review"]
    : t === "role"
      ? ["dm", "post"]
      : t === "keyword"
        ? ["reply", "post"]
        : ["post"];
}
