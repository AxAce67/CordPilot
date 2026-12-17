import { expect, it } from "vitest";
import { levelOf, levelsChange, type LevelSettings } from "../src";
import { initialLevels, MAX_LEVEL, rewardRoles, xpFor } from "../src/levels/schema";
import { giveawayMessage, ineligible, type Giveaway } from "../src/modules/giveaways";

it("turns XP into levels and back", () => {
  expect(levelOf(0)).toEqual({ level: 0, into: 0, needed: 100 });
  expect(levelOf(99).level).toBe(0);
  for (const level of [1, 2, 10, MAX_LEVEL]) {
    expect(levelOf(xpFor(level)).level).toBe(level);
    expect(levelOf(xpFor(level) - 1).level).toBe(level - 1);
  }
  expect(levelOf(xpFor(MAX_LEVEL) * 2).level).toBe(MAX_LEVEL);
});

it("gives reached reward roles and takes the others", () => {
  const rewards = [
    { level: 5, role: "a" },
    { level: 10, role: "b" },
    { level: 20, role: "c" },
  ];
  expect(rewardRoles({ rewards, keepRoles: true }, 12)).toEqual({ give: ["a", "b"], take: ["c"] });
  expect(rewardRoles({ rewards, keepRoles: false }, 12)).toEqual({ give: ["b"], take: ["a", "c"] });
  expect(rewardRoles({ rewards, keepRoles: false }, 1)).toEqual({ give: [], take: ["a", "b", "c"] });
});

it("accepts exactly one kind of level change", () => {
  const config: LevelSettings = { ...initialLevels, on: true };
  const user = "100000000000000001";
  expect(levelsChange.safeParse({ config, previous: initialLevels }).success).toBe(true);
  expect(levelsChange.safeParse({ user, level: 3 }).success).toBe(true);
  expect(levelsChange.safeParse({ reset: false }).success).toBe(false);
  expect(levelsChange.safeParse({ reset: true, user }).success).toBe(false);
});

const giveaway: Giveaway = {
  id: "g",
  guild: "1",
  channel: "2",
  message: "3",
  prize: "Nitro",
  description: null,
  winners: 1,
  role: "r",
  memberDays: 7,
  lang: "ja",
  color: "#555555",
  status: "open",
  picked: [],
  created: new Date(0),
  ends: new Date(1000),
  ended: null,
};

it("checks the role and the time in the server for giveaways", () => {
  const now = Date.now();
  const long = now - 8 * 86_400_000;
  expect(ineligible(giveaway, { roles: ["r"], joinedAt: long }, now)).toBeUndefined();
  expect(ineligible(giveaway, { roles: [], joinedAt: long }, now)).toBe("role");
  expect(ineligible(giveaway, { roles: ["r"], joinedAt: now }, now)).toBe("days");
  expect(ineligible(giveaway, { roles: ["r"], joinedAt: null }, now)).toBe("days");
});

it("closes the button once the winners are drawn", () => {
  const button = (g: Giveaway) => giveawayMessage(g, 4).components[0]!.components[0]!;
  expect(button(giveaway)).toMatchObject({ disabled: false, label: "参加する (4)" });
  const drawn = { ...giveaway, status: "drawn" as const, picked: [{ id: "9", name: "x" }] };
  expect(button(drawn)).toMatchObject({ disabled: true, label: "終了 (4)" });
  expect(giveawayMessage(drawn, 4).embeds[0]!.description).toContain("<@9>");
});
