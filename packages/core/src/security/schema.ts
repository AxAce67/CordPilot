import { z } from "zod";
const id = z.string().regex(/^\d{17,20}$/);
const ids = z
  .array(id)
  .max(100)
  .refine((a) => new Set(a).size === a.length);
const modes = ["off", "monitor"] as const;
const messages = [...modes, "delete", "timeout"] as const;
const joins = [...modes, "timeout"] as const;
export const options = {
  honeypot: [...messages, "kick", "ban"],
  spam: messages,
  mentions: messages,
  invite: messages,
  phishing: messages,
  raid: joins,
  young: joins,
  bots: [...modes, "kick"],
  nuke: modes,
} as const;
export type Rule = keyof typeof options;
const domain = z
  .string()
  .trim()
  .toLowerCase()
  .max(253)
  .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/);
const count = (min: number, max: number) => z.number().int().min(min).max(max);
export const policy = z
  .object({
    honeypot: z.enum(options.honeypot),
    spam: z.enum(messages),
    mentions: z.enum(messages),
    invite: z.enum(messages),
    phishing: z.enum(messages),
    raid: z.enum(joins),
    young: z.enum(joins),
    bots: z.enum(options.bots),
    nuke: z.enum(modes),
    trap: z.union([id, z.literal("new")]).optional(),
    log: id.optional(),
    roles: ids,
    users: ids,
    channels: ids,
    domains: z.array(domain).max(500),
    minutes: count(1, 40320),
    burst: count(2, 100),
    seconds: count(1, 60),
    duplicates: count(2, 100),
    mentionCount: count(1, 100),
    joins: count(2, 500),
    joinSeconds: count(1, 300),
    ageHours: count(1, 8760),
    changes: count(2, 100),
    dm: z.boolean(),
    clean: z.boolean(),
  })
  .strict();
export type Policy = z.infer<typeof policy>;
export const initial: Policy = {
  honeypot: "off",
  spam: "off",
  mentions: "off",
  invite: "off",
  phishing: "off",
  raid: "off",
  young: "off",
  bots: "off",
  nuke: "off",
  roles: [],
  users: [],
  channels: [],
  domains: [],
  minutes: 10,
  burst: 6,
  seconds: 5,
  duplicates: 4,
  mentionCount: 5,
  joins: 15,
  joinSeconds: 10,
  ageHours: 24,
  changes: 3,
  dm: false,
  clean: false,
};
export const securityChange = z.discriminatedUnion("action", [
  z.object({ action: z.literal("configure"), config: policy, previous: policy.optional() }),
  z.object({ action: z.enum(["lock", "unlock"]), channels: ids.refine((a) => a.length > 0) }),
]);
