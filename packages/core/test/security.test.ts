import { expect, it, vi } from "vitest";
import { needsApproval, type Ctx, type Snapshot } from "../src";
import { securityPlan } from "../src/security";
import { initial, policy } from "../src/security/schema";
import { applyLock, blocked } from "../src/security/lock";
const channelId = "111111111111111111";
const snap = {
  guild: { id: "guild" },
  roles: [],
  channels: [{ id: channelId, type: 0, overwrites: [] }],
  actor: { permissions: "8" },
  bot: { permissions: "8" },
} as unknown as Snapshot;
const ctx = { db: { query: { moduleConfigs: { findFirst: async () => null } } } } as unknown as Ctx;
const plan = (values: unknown, snapshot = snap) =>
  securityPlan(ctx, { source: "dashboard", userId: "u" }, snapshot, { action: "configure", config: values });
it("rejects invalid thresholds, unknown actions and non-admins", async () => {
  expect(policy.safeParse({ ...initial, seconds: 0 }).success).toBe(false);
  expect(policy.safeParse({ ...initial, nuke: "ban" }).success).toBe(false);
  await expect(plan(initial, { ...snap, actor: { ...snap.actor!, permissions: "32" } })).rejects.toThrow("管理者");
});
it("requires approval for new traps and publishes notice before enforcement", async () => {
  const { plan: p } = await plan({ ...initial, honeypot: "monitor", trap: "new" });
  expect(p.steps.map((s) => s.op)).toEqual(["create_channel", "trap_notice", "set_module_config"]);
  expect(needsApproval(p, "auto", snap)).toBe(true);
  expect(
    (await plan({ ...initial, trap: channelId, log: channelId, honeypot: "timeout" })).plan.issues.length,
  ).toBeGreaterThan(0);
});
it("keeps unrelated bits and refuses to restore over later changes", async () => {
  const original = { allow: "3072", deny: "64" };
  const result = blocked(original);
  expect(result.allow).toEqual("1024");
  expect(BigInt(result.deny) & 2112n).toBe(2112n);
  const rest = {
    get: async () => ({ guild_id: "guild", permission_overwrites: [{ id: "guild", allow: "4", deny: "64" }] }),
    put: vi.fn(),
  };
  await expect(
    applyLock({ rest } as unknown as Ctx, "guild", { op: "lockdown", channelId, unlock: true, original }),
  ).rejects.toThrow("上書き");
  expect(rest.put).not.toHaveBeenCalled();
});
it("forgets the lock when Discord refuses it", async () => {
  const del = vi.fn(() => ({ where: async () => {} }));
  const db = { insert: () => ({ values: async () => {} }), delete: del };
  const rest = {
    get: async () => ({ guild_id: "guild", permission_overwrites: [] }),
    put: async () => Promise.reject(new Error("Missing Permissions")),
  };
  await expect(
    applyLock({ rest, db } as unknown as Ctx, "guild", { op: "lockdown", channelId, unlock: false, original: null }),
  ).rejects.toThrow("Missing");
  expect(del).toHaveBeenCalled();
});
