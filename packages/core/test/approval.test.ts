import { describe, expect, it } from "vitest";
import { isLooser, needsApproval, toBits, type Plan, type Snapshot, type Step } from "../src";

const snap = {
  roles: [
    { id: "safe", permissions: toBits(["SendMessages"]).toString() },
    { id: "mod", permissions: toBits(["BanMembers"]).toString() },
  ],
} as unknown as Snapshot;
const plan = (...steps: Step[]): Plan => ({ guildId: "g", steps, issues: [] });

describe("approval modes", () => {
  const rename: Step = { op: "update_channel", channelId: "c", name: "a", type: 0, body: { name: "b" } };
  const del: Step = { op: "delete_channel", channelId: "c", name: "a", type: 0 };

  it("off never asks, always always asks", () => {
    expect(needsApproval(plan(del), "off", snap)).toBe(false);
    expect(needsApproval(plan(rename), "always", snap)).toBe(true);
  });

  it("auto asks only for dangerous steps", () => {
    expect(needsApproval(plan(rename), "auto", snap)).toBe(false);
    expect(needsApproval(plan(rename, del), "auto", snap)).toBe(true);
    expect(needsApproval(plan({ ...rename, overwrites: [] }), "auto", snap)).toBe(true);
    expect(
      needsApproval(plan({ op: "add_member_role", userId: "u", user: "u", roleId: "safe", role: "s" }), "auto", snap),
    ).toBe(false);
    expect(
      needsApproval(plan({ op: "add_member_role", userId: "u", user: "u", roleId: "mod", role: "m" }), "auto", snap),
    ).toBe(true);
    expect(
      needsApproval(plan({ op: "update_member", userId: "u", user: "u", body: {}, timeoutMinutes: 5 }), "auto", snap),
    ).toBe(true);
    expect(needsApproval(plan({ op: "send_message", channelId: "c", channel: "c", body: {} }), "auto", snap)).toBe(
      false,
    );
  });

  it("changing the approval mode itself is always approved by DM", () => {
    expect(needsApproval(plan({ op: "set_approval_mode", mode: "off", from: "auto" }), "off", snap)).toBe(true);
  });

  it("orders modes by strictness", () => {
    expect(isLooser("off", "auto")).toBe(true);
    expect(isLooser("auto", "always")).toBe(true);
    expect(isLooser("always", "off")).toBe(false);
    expect(isLooser("auto", "auto")).toBe(false);
    expect(isLooser("always", "readonly")).toBe(true);
    expect(isLooser("readonly", "always")).toBe(false);
    expect(needsApproval(plan(rename), "readonly", snap)).toBe(true);
  });
});
