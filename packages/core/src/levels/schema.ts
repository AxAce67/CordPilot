import { z } from "zod";

const id = z.string().regex(/^\d{17,20}$/);
const xp = z.number().int().min(0).max(100);
export const MAX_LEVEL = 500;
const level = z.number().int().min(1).max(MAX_LEVEL);

export const levelSettings = z.strictObject({
  on: z.boolean(),
  messageXp: xp.describe("XP for a message, at most once a minute per member"),
  voiceXp: xp.describe("XP per minute in voice together with someone else"),
  notice: z.enum(["off", "here", "channel"]).describe("Where to post when someone levels up; here = where they are"),
  channel: id.optional().describe("Required when notice is channel"),
  rewards: z
    .array(z.object({ level, role: id }))
    .max(25)
    .describe("Roles given from a level on"),
  keepRoles: z.boolean().describe("Keep the roles of lower levels; false = only the highest"),
  excludeChannels: z.array(id).max(50).describe("Channels or categories without XP"),
  excludeRoles: z.array(id).max(25).describe("Members with these roles get no XP"),
});
export type LevelSettings = z.infer<typeof levelSettings>;

export const initialLevels: LevelSettings = {
  on: false,
  messageXp: 20,
  voiceXp: 10,
  notice: "here",
  rewards: [],
  keepRoles: true,
  excludeChannels: [],
  excludeRoles: [],
};

export const levelsChange = z.union([
  z.strictObject({ config: levelSettings, previous: levelSettings }),
  z.strictObject({ user: id, level: z.number().int().min(0).max(MAX_LEVEL) }).describe("Set one member's level"),
  z.strictObject({ reset: z.literal(true) }).describe("Delete everyone's levels; can't be undone"),
]);

const stepTo = (next: number) => 5 * (next - 1) ** 2 + 50 * (next - 1) + 100;

/** XP needed in total to reach a level. */
export function xpFor(target: number) {
  let total = 0;
  for (let next = 1; next <= target; next++) total += stepTo(next);
  return total;
}

export function levelOf(total: number) {
  let level = 0;
  let left = total;
  while (level < MAX_LEVEL && left >= stepTo(level + 1)) left -= stepTo(++level);
  return { level, into: left, needed: stepTo(level + 1) };
}

/** The reward roles a member should have and the ones they should not. */
export function rewardRoles({ rewards, keepRoles }: Pick<LevelSettings, "rewards" | "keepRoles">, level: number) {
  const reached = rewards.filter((r) => r.level <= level);
  const top = Math.max(0, ...reached.map((r) => r.level));
  const give = reached.filter((r) => keepRoles || r.level === top).map((r) => r.role);
  return { give, take: rewards.map((r) => r.role).filter((role) => !give.includes(role)) };
}
