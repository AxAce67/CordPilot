import { expect, it } from "vitest";
import type { Ctx, Snapshot } from "../src";
import { prepare } from "../src/staff/activity";
import { crossed, staffPlan } from "../src/staff/cases";
import { defaults, settings, staffChange, type Settings } from "../src/staff/schema";

const channel = "111111111111111111";
const config: Settings = {
  ...defaults,
  logs: [{ category: "message", title: "Log", color: "#ababab", days: 1, channel }],
};
const event = {
  category: "message" as const,
  guildId: "g",
  event: "delete",
  body: "private",
  userId: "u",
  roles: ["r"],
  channelId: "c",
};
it("requires separate opt-ins for an event and its message body", () => {
  expect(prepare(defaults, event)).toBeUndefined();
  expect(prepare(config, event)?.detail).toBe("");
  expect(
    prepare(
      { ...config, content: true },
      { ...event, body: "private https://example.invalid/" + ["webhooks", "123", "secret"].join("/") },
    )?.detail,
  ).toBe("private [redacted]");
});
it("skips excluded members, roles, channels and the destination itself", () => {
  for (const rule of [{ excludeUsers: ["u"] }, { excludeRoles: ["r"] }, { excludeChannels: ["c"] }])
    expect(prepare({ ...config, ...rule }, event)).toBeUndefined();
  expect(prepare(config, { ...event, channelId: channel })).toBeUndefined();
  expect(prepare({ ...config, excludeChannels: ["other"] }, { ...event, previousChannelId: "other" })).toBeUndefined();
  expect(prepare({ ...config, excludeRoles: ["r"] }, { ...event, roles: undefined })).toBeUndefined();
});
it("only triggers newly crossed thresholds and orders the highest first", () => {
  expect(crossed(defaults, 0, 10)).toEqual([]);
  expect(crossed({ ...defaults, automatic: true }, 1, 10).map((t) => t.points)).toEqual([10, 5, 3]);
});
it("rejects duplicate thresholds, unlimited log retention and zero point warnings", () => {
  expect(settings.safeParse({ ...config, thresholds: [...config.thresholds, ...config.thresholds] }).success).toBe(
    false,
  );
  expect(settings.safeParse({ ...config, logs: config.logs.map((r) => ({ ...r, days: 0 })) }).success).toBe(false);
  expect(staffChange.safeParse({ action: "warn", user: channel, reason: "x", dm: false, points: 0 }).success).toBe(
    false,
  );
});
const ctx = { db: { query: { moduleConfigs: { findFirst: async () => null } } } } as unknown as Ctx;
const plan = (permissions = "8", previous = defaults) =>
  staffPlan(
    ctx,
    { source: "dashboard", userId: "u" },
    {
      guild: { id: "g" },
      actor: { permissions },
      bot: { permissions: "8" },
      roles: [],
      channels: [{ id: channel, name: "public", type: 0, overwrites: [] }],
    } as unknown as Snapshot,
    { action: "settings", config, previous },
  );
it("requires administrator privileges and a fresh settings snapshot", async () => {
  await expect(plan("32")).rejects.toThrow("管理者");
  await expect(plan("8", config)).rejects.toThrow("更新");
});
it("blocks forwarding to a public channel", async () => {
  expect(JSON.stringify((await plan()).plan.issues)).toContain("非公開");
});
