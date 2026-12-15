import { describe, expect, it } from "vitest";
import { buildRevert, type Plan } from "../src";

const ok = (...ids: (string | undefined)[]) => ({
  ok: true,
  results: ids.map((id, index) => ({ index, ok: true, ...(id ? { id } : {}) })),
});
const before = {
  guild: { name: "Old", afkTimeout: 300, widget: { enabled: false, channel: null } },
  roles: [
    { id: "r1", name: "Admin", permissions: [] },
    { id: "r2", name: "Mod", color: "#ff0000", permissions: [] },
    { id: "r3", name: "Member", permissions: [] },
  ],
  categories: [
    {
      id: "c1",
      name: "Info",
      channels: [
        { id: "t1", name: "rules", type: "text", topic: "old" },
        { id: "t2", name: "news", type: "text" },
      ],
    },
  ],
  channels: [{ id: "t3", name: "general", type: "text" }],
};

describe("buildRevert", () => {
  it("restores only what a spec operation touched, deletes what it created, recreates what it deleted", () => {
    const plan: Plan = {
      guildId: "g",
      issues: [],
      steps: [
        { op: "create_role", name: "New", body: {} },
        { op: "update_role", roleId: "r2", name: "Mod", body: { color: 1 } },
        { op: "update_channel", channelId: "t1", name: "rules", type: 0, body: { topic: "new" } },
        { op: "delete_channel", channelId: "t3", name: "general", type: 0 },
        { op: "update_guild", body: { afk_timeout: 900 }, channels: {} },
      ],
    };
    const r = buildRevert("server_spec", plan, ok("newRole", undefined, undefined, undefined, undefined), before);
    expect(r.input).toEqual({
      guild: { afkTimeout: 300 },
      roles: [{ id: "r2", name: "Mod", color: "#ff0000", permissions: [] }],
      categories: [{ id: "c1", name: "Info", channels: [{ id: "t1", name: "rules", type: "text", topic: "old" }] }],
      channels: [{ name: "general", type: "text" }],
      delete: { roles: ["newRole"], channels: [], emojis: [], stickers: [], soundboard: [], automod: [] },
    });
    expect(r.notes.join()).toContain("メッセージは戻りません");
  });

  it("writes defaults back for fields the operation changed but the export omitted", () => {
    const plan: Plan = {
      guildId: "g",
      issues: [],
      steps: [
        {
          op: "update_channel",
          channelId: "t2",
          name: "news",
          type: 0,
          body: { topic: "x", nsfw: true },
          overwrites: [],
        },
        { op: "update_role", roleId: "r3", name: "Member", body: { hoist: true, color: 5 } },
        { op: "update_channel", channelId: "c1", name: "Info", type: 4, body: {}, overwrites: [] },
      ],
    };
    const input = buildRevert("server_spec", plan, ok(undefined, undefined, undefined), before).input as {
      roles: unknown[];
      categories: { overwrites?: unknown[]; channels: unknown[] }[];
    };
    expect(input.roles).toEqual([{ id: "r3", name: "Member", permissions: [], color: 0, hoist: false }]);
    expect(input.categories[0]!.overwrites).toEqual([]);
    expect(input.categories[0]!.channels).toEqual([
      { id: "t2", name: "news", type: "text", topic: "", nsfw: false, overwrites: [] },
    ]);
  });

  it("includes every role to restore the previous order", () => {
    const plan: Plan = { guildId: "g", issues: [], steps: [{ op: "reorder_roles", order: [] }] };
    expect((buildRevert("server_spec", plan, ok(undefined), before).input as { roles: unknown[] }).roles).toEqual([
      { id: "r1", name: "Admin" },
      { id: "r2", name: "Mod" },
      { id: "r3", name: "Member" },
    ]);
  });

  it("skips steps that did not succeed", () => {
    const plan: Plan = {
      guildId: "g",
      issues: [],
      steps: [
        { op: "create_role", name: "A", body: {} },
        { op: "create_role", name: "B", body: {} },
      ],
    };
    const result = {
      ok: false,
      results: [
        { index: 0, ok: true, id: "a" },
        { index: 1, ok: false, error: "x" },
      ],
    };
    expect(
      (buildRevert("server_spec", plan, result, before).input as { delete: { roles: string[] } }).delete.roles,
    ).toEqual(["a"]);
  });

  it("inverts member actions and lists what cannot be undone", () => {
    const plan: Plan = {
      guildId: "g",
      issues: [],
      steps: [
        { op: "add_member_role", userId: "u1", user: "a", roleId: "r2", role: "Mod" },
        { op: "update_member", userId: "u1", user: "a", body: { nick: "new" } },
        { op: "ban_member", userId: "u2", user: "b", deleteMessageSeconds: 0 },
        { op: "kick_member", userId: "u3", user: "c" },
      ],
    };
    const r = buildRevert("member_actions", plan, ok(undefined, undefined, undefined, undefined), {
      u1: { userId: "u1", username: "a", member: { roles: [], nick: "old", timedOutUntil: null }, banned: false },
    });
    expect(r.input).toEqual([
      { action: "remove_roles", user: "u1", roles: ["r2"] },
      { action: "set_nickname", user: "u1", nickname: "old" },
      { action: "unban", user: "u2" },
    ]);
    expect(r.notes.join()).toContain("キック");
  });

  it("deletes created resources and restores the previous server icon", () => {
    const plan: Plan = {
      guildId: "g",
      issues: [],
      steps: [
        { op: "create_invite", channelId: "t1", channel: "rules", body: {} },
        { op: "set_guild_image", field: "icon", url: "https://example.com/x.png" },
      ],
    };
    expect(
      buildRevert("server_actions", plan, ok("abc", undefined), { icon: "hash1", banner: null, splash: null }).input,
    ).toEqual([
      { action: "delete_invite", code: "abc" },
      { action: "set_image", target: "icon", url: "https://cdn.discordapp.com/icons/g/hash1.png?size=4096" },
    ]);
  });
});
