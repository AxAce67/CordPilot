import { expect, it } from "vitest";
import { ALL_PERMISSIONS, needsApproval, type Snapshot } from "../src";
import { communityPlan } from "../src/modules/community";

const id = "100000000000000001",
  channelId = "100000000000000002";
const snap = {
  guild: { id: "g", ownerId: "owner" },
  bot: { permissions: String(ALL_PERMISSIONS), topRole: { position: 10 } },
  roles: [{ id, position: 1, name: "Members", permissions: "0" }],
  channels: [{ id: channelId, type: 0, overwrites: [] }],
} as unknown as Snapshot;
const panel = { key: "roles" as const, title: "Roles", style: "buttons" as const, roleIds: [id], channelId };
const current = { enabled: true as const, panels: [{ ...panel, messageId: "message" }] };
it("requires approval for role panels and preserves the original message on edit", () => {
  const plan = communityPlan(snap, { panels: [{ ...panel, style: "select" }] }, current);
  expect(plan.issues).toEqual([]);
  expect(plan.steps[0]).toMatchObject({ op: "update_panel", messageId: "message" });
  expect(needsApproval(plan, "auto", snap)).toBe(true);
  expect(communityPlan(snap, current, current).steps).toEqual([]);
  expect(communityPlan(snap, null, current).steps.map((s) => s.op)).toEqual([
    "delete_panel_message",
    "set_module_config",
  ]);
});
it("blocks privileged, integrated, staff and higher roles", () => {
  const input = { joinRole: id, panels: [] };
  for (const patch of [{ permissions: "8" }, { managed: true }, { position: 11 }]) {
    const copy = structuredClone(snap);
    Object.assign(copy.roles[0]!, patch);
    expect(communityPlan(copy, input, null).issues.some((i) => i.level === "error")).toBe(true);
  }
  expect(communityPlan(snap, input, null, new Set([id])).issues).toHaveLength(1);
});
it("ignores untrusted panel message IDs when creating panels", () => {
  const plan = communityPlan(snap, current, null);
  expect(plan.steps[0]).toMatchObject({ op: "post_panel", body: { allowed_mentions: { parse: [] } } });
  expect(JSON.stringify(plan.steps)).not.toContain('"messageId"');
});

it("checks fresh role hierarchy without loading unrelated server resources", async () => {
  const { changeCommunityRole } = await import("../src");
  const reads: string[] = [];
  const writes: string[] = [];
  let position = 1;
  const rest = {
    async get(path: string) {
      reads.push(path);
      switch (decodeURIComponent(path)) {
        case "/guilds/g":
          return { id: "g", owner_id: "owner", features: [] };
        case "/users/@me":
          return { id: "bot" };
        case "/guilds/g/roles":
          return [
            { id, position, permissions: "0" },
            { id: "top", position: 10, permissions: String(ALL_PERMISSIONS) },
          ];
        case "/guilds/g/channels":
          return [];
        case "/guilds/g/members/bot":
          return { roles: ["top"] };
        case "/guilds/g/members/user":
          return { roles: [id] };
        default:
          throw new Error("Unexpected resource " + path);
      }
    },
    async put(path: string) {
      writes.push("add " + path);
    },
    async delete(path: string) {
      writes.push("remove " + path);
    },
  };
  const ctx = {
    rest,
    db: { query: { moduleConfigs: { findFirst: async () => null } } },
  } as unknown as import("../src").Ctx;
  expect(await changeCommunityRole(ctx, "g", "user", id, false)).toBe(true);
  expect(reads).toHaveLength(5);
  expect(await changeCommunityRole(ctx, "g", "user", id, true)).toBe(false);
  expect(reads).toHaveLength(10);
  position = 11;
  await expect(changeCommunityRole(ctx, "g", "user", id, true)).rejects.toThrow("Role not available");
  expect(writes).toEqual(["add /guilds/g/members/user/roles/" + id, "remove /guilds/g/members/user/roles/" + id]);
});

import { admissionMode } from "../src/modules/admissions";
import { renderNotice, requiresWeb } from "../src/modules/community-text";
const gate = {
  verified: id,
  mode: "button",
  channelId,
  title: "Welcome",
  description: "Rules",
  label: "Accept",
  color: "#555555",
  minutes: 60,
  expiry: "review",
  youngHours: 24,
  youngMode: "web",
  raidMode: "manual",
  raidMinutes: 30,
} as const;
it("raises verification only when needed and never downgrades manual review", () => {
  expect(admissionMode(gate, 86400000, false)).toBe("button");
  expect(admissionMode(gate, 86399999, false)).toBe("web");
  expect(admissionMode(gate, 100, true)).toBe("manual");
  expect(admissionMode({ ...gate, mode: "manual" }, 100, false)).toBe("manual");
  expect(admissionMode({ ...gate, raidMinutes: 0, youngHours: 0 }, 10, true)).toBe("button");
  expect(requiresWeb(gate)).toBe(true);
  expect(requiresWeb({ ...gate, mode: "manual" })).toBe(false);
});
it("blocks role reuse and inaccessible verification channels", () => {
  const v = { ...gate, youngHours: 0 };
  const result = communityPlan(snap, { panels: [], verification: v, joinRole: id }, null);
  expect(result.issues.map((r) => r.message).join()).toContain("認証専用");
  expect(result.issues.map((r) => r.message).join()).toContain("未認証");
});
it("renders member counts and avoids recursive variable expansion", () => {
  expect(renderNotice({ title: "{user}", description: "{server} · {count}" }, "{server}", "team", 42)).toEqual({
    title: "{server}",
    description: "team · 42",
  });
});
