import { expect, it } from "vitest";
import { automation, initial, reviewJoin, type Automation } from "../src/automation/schema";
import { automationPlan } from "../src/automation/config";
import { backupSlot } from "../src/automation/backups";
import { needsApproval, type Snapshot, type Ctx } from "../src";
const guild = "100000000000000001";
const ctx = { db: { query: { moduleConfigs: { findFirst: async () => null } } } } as unknown as Ctx;
const change = (config: Automation, permissions = "8", previous = initial) =>
  automationPlan(
    ctx,
    { userId: "u", source: "dashboard" },
    { guild: { id: guild }, actor: { permissions }, bot: { permissions: "8" } } as unknown as Snapshot,
    { previous, config },
  );
const active: Automation = {
  ...initial,
  workflowsOn: true,
  rules: [{ name: "Review", enabled: true, trigger: { type: "join", hours: 24 }, action: { type: "review" } }],
};
it("selects the Monday UTC backup boundary", () => {
  const sun = new Date("2026-12-13T23:59:59Z"),
    mon = new Date(+sun + 1000);
  expect(backupSlot("off", mon)).toBeNull();
  expect(backupSlot("weekly", sun)).not.toEqual(backupSlot("weekly", mon));
  expect(backupSlot("weekly", mon)).toBe(backupSlot("weekly", new Date(+mon + 86400000)));
  expect(backupSlot("daily", sun)).not.toBe(backupSlot("daily", mon));
});
it("requires admin, a current configuration, and approval in auto mode", async () => {
  const config = { ...initial, keep: 10 };
  await expect(change(config, "32")).rejects.toThrow("管理者");
  await expect(change(config, "8", config)).rejects.toThrow("設定");
  const { plan, before } = await change(config);
  expect(needsApproval(plan, "auto", {} as Snapshot)).toBe(true);
  expect(before).toEqual({ config: initial, previous: config });
});
it("uses enabled rules only and requires a verification panel for review", async () => {
  expect(reviewJoin(active, 86399999)).toBe(true);
  expect(reviewJoin(active, 86400000)).toBe(false);
  expect(reviewJoin({ ...active, workflowsOn: false }, 0)).toBe(false);
  expect((await change(active)).plan.issues).toHaveLength(1);
});
it("reserves ticket commands, blocks unsafe links and caps retention", () => {
  const command = { name: "faq", description: "Help", cooldown: 1, argument: false, reply: { body: "ok" } };
  expect(automation.safeParse({ ...initial, commands: [command] }).success).toBe(true);
  expect(automation.safeParse({ ...initial, commands: [{ ...command, name: "ticket" }] }).success).toBe(false);
  expect(
    automation.safeParse({
      ...initial,
      commands: [{ ...command, reply: { body: "test", link: { label: "open", url: "javascript:void(0)" } } }],
    }).success,
  ).toBe(false);
  expect(automation.safeParse({ ...initial, keep: 31 }).success).toBe(false);
});
