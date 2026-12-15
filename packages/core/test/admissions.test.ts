import { expect, it } from "vitest";
import { needsApproval, type Ctx, type Snapshot } from "../src";
import { reviewPlan } from "../src/modules/admissions";

const snap = { guild: { id: "guild" }, actor: { permissions: "8" } } as unknown as Snapshot;
const row = { id: "r1", user: "member", status: "review" };
const ctx = { db: { query: { admissions: { findFirst: async () => row } } } } as unknown as Ctx;

it("plans a review decision that always needs approval", async () => {
  const { plan } = await reviewPlan(ctx, { source: "mcp", userId: "admin" }, snap, { id: "r1", approve: true });
  expect(plan.steps).toEqual([{ op: "review_member", id: "r1", user: "member", approve: true }]);
  expect(needsApproval(plan, "auto", snap)).toBe(true);
});
it("refuses local, self and non-admin decisions", async () => {
  await expect(reviewPlan(ctx, { source: "mcp", userId: null }, snap, { id: "r1", approve: true })).rejects.toThrow(
    "リモート接続",
  );
  await expect(
    reviewPlan(ctx, { source: "mcp", userId: "member" }, snap, { id: "r1", approve: false }),
  ).rejects.toThrow("見つかりません");
  const member = { ...snap, actor: { permissions: "32" } } as unknown as Snapshot;
  await expect(
    reviewPlan(ctx, { source: "mcp", userId: "admin" }, member, { id: "r1", approve: true }),
  ).rejects.toThrow("管理者");
});
