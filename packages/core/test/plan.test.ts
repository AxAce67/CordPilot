import { ChannelType } from "discord-api-types/v10";
import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, buildPlan, exportSpec, formatPlan, hasErrors, ServerSpecSchema, toBits, type Snapshot, type ServerSpecInput } from "../src";

const G = "100000000000000000";

function snap(over: Partial<Snapshot> = {}): Snapshot {
  return {
    guild: { id: G, name: "Test", ownerId: "1" },
    bot: { userId: "2", permissions: toBits(["ManageRoles", "ManageChannels", "ViewChannel", "SendMessages"]).toString(), topRole: { id: "100000000000000350", position: 5 } },
    roles: [
      { id: G, name: "@everyone", color: 0, hoist: false, mentionable: false, permissions: toBits(["ViewChannel", "SendMessages"]).toString(), position: 0, managed: false },
      { id: "100000000000000300", name: "Member", color: 0, hoist: false, mentionable: false, permissions: "0", position: 1, managed: false },
      { id: "100000000000000301", name: "Owner", color: 0, hoist: true, mentionable: false, permissions: "0", position: 9, managed: false },
    ],
    channels: [
      { id: "100000000000000400", name: "Info", type: ChannelType.GuildCategory, parentId: null, position: 0, overwrites: [] },
      { id: "100000000000000401", name: "rules", type: ChannelType.GuildText, parentId: "100000000000000400", position: 0, topic: "", overwrites: [] },
      { id: "100000000000000402", name: "general", type: ChannelType.GuildText, parentId: null, position: 1, overwrites: [] },
    ],
    ...over,
  };
}

const plan = (s: ServerSpecInput, sn = snap()) => buildPlan(sn, ServerSpecSchema.parse(s));

describe("buildPlan", () => {
  it("is a no-op when the spec matches the server", () => {
    const p = plan({ categories: [{ name: "Info", channels: [{ name: "rules" }] }], channels: [{ name: "general" }] });
    expect(p.steps).toEqual([]);
    expect(p.issues).toEqual([]);
  });

  it("round-trips: exported spec plans to no changes", () => {
    const sn = snap();
    const p = buildPlan(sn, ServerSpecSchema.parse(exportSpec(sn)));
    expect(p.steps).toEqual([]);
  });

  it("creates roles, categories and channels in dependency order", () => {
    const p = plan({
      roles: [{ name: "Staff", color: "#ff0000", permissions: ["ViewChannel"] }],
      categories: [
        {
          name: "Staff Room",
          overwrites: [{ target: "@everyone", deny: ["ViewChannel"] }, { target: "Staff", allow: ["ViewChannel"] }],
          channels: [{ name: "Staff Chat" }, { name: "Staff Voice", type: "voice" }],
        },
      ],
    });
    expect(hasErrors(p)).toBe(false);
    expect(p.steps.map((s) => s.op)).toEqual(["create_role", "create_channel", "create_channel", "create_channel"]);
    expect(p.steps[0]).toMatchObject({ name: "Staff", color: 0xff0000 });
    expect(p.steps[1]).toMatchObject({ type: ChannelType.GuildCategory, overwrites: [{ target: { kind: "role", id: G } }, { target: { kind: "newRole", name: "Staff" } }] });
    expect(p.steps[2]).toMatchObject({ name: "staff-chat", parent: { kind: "new", name: "Staff Room" } });
    expect(p.steps[3]).toMatchObject({ name: "Staff Voice", type: ChannelType.GuildVoice });
  });

  it("matches text channels by Discord-normalized name", () => {
    const p = plan({ channels: [{ name: "General", topic: "hello" }] });
    expect(p.steps).toEqual([{ op: "update_channel", channelId: "100000000000000402", name: "general", type: ChannelType.GuildText, changes: { topic: "hello" } }]);
  });

  it("moves an existing channel into a declared category instead of duplicating it", () => {
    const p = plan({ categories: [{ name: "Info", channels: [{ name: "general" }] }] });
    expect(p.steps).toEqual([
      { op: "update_channel", channelId: "100000000000000402", name: "general", type: ChannelType.GuildText, changes: { parent: { kind: "existing", id: "100000000000000400" } } },
    ]);
  });

  it("preserves member overwrites when replacing role overwrites", () => {
    const sn = snap();
    sn.channels[2]!.overwrites = [{ id: "100000000000000999", type: 1, allow: "1024", deny: "0" }];
    const p = plan({ channels: [{ name: "general", overwrites: [{ target: "Member", deny: ["SendMessages"] }] }] }, sn);
    const step = p.steps[0]!;
    expect(step.op === "update_channel" && step.changes.overwrites).toEqual([
      { target: { kind: "role", id: "100000000000000300" }, allow: "0", deny: toBits(["SendMessages"]).toString() },
      { target: { kind: "member", id: "100000000000000999" }, allow: "1024", deny: "0" },
    ]);
  });

  it("refuses to grant permissions the bot does not have", () => {
    const p = plan({ roles: [{ name: "Mod", permissions: ["BanMembers"] }] });
    expect(p.issues).toContainEqual(expect.objectContaining({ level: "error", message: expect.stringContaining("BanMembers") }));
  });

  it("allows anything when the bot is Administrator", () => {
    const p = plan({ roles: [{ name: "Mod", permissions: ["BanMembers"] }] }, snap({ bot: { userId: "2", permissions: ALL_PERMISSIONS.toString(), topRole: { id: "100000000000000350", position: 5 } } }));
    expect(hasErrors(p)).toBe(false);
    expect(p.issues).toContainEqual(expect.objectContaining({ level: "warning" }));
  });

  it("breaks position ties by role ID like Discord does", () => {
    const sn = snap({ bot: { userId: "2", permissions: ALL_PERMISSIONS.toString(), topRole: { id: "100000000000000350", position: 1 } } });
    sn.roles.push({ id: "100000000000000360", name: "Newer", color: 0, hoist: false, mentionable: false, permissions: "0", position: 1, managed: false });
    sn.roles.push({ id: "100000000000000340", name: "Older", color: 0, hoist: false, mentionable: false, permissions: "0", position: 1, managed: false });
    expect(hasErrors(plan({ delete: { roles: ["Newer"] } }, sn))).toBe(false);
    expect(hasErrors(plan({ delete: { roles: ["Older"] } }, sn))).toBe(true);
  });

  it("warns about dangerous permissions only when newly granted", () => {
    const sn = snap();
    sn.roles[1]!.permissions = toBits(["BanMembers"]).toString();
    expect(plan({ roles: [{ name: "Member", permissions: ["BanMembers"] }] }, sn).issues).toEqual([]);
  });

  it("refuses to edit or delete roles above the bot", () => {
    expect(hasErrors(plan({ roles: [{ name: "Owner", hoist: false }] }))).toBe(true);
    expect(hasErrors(plan({ delete: { roles: ["Owner"] } }))).toBe(true);
    expect(hasErrors(plan({ delete: { roles: ["@everyone"] } }))).toBe(true);
  });

  it("errors on unknown overwrite targets and requires the bot's manage permissions", () => {
    expect(hasErrors(plan({ channels: [{ name: "x", overwrites: [{ target: "Nope", deny: ["ViewChannel"] }] }] }))).toBe(true);
    const weak = snap({ bot: { userId: "2", permissions: "0", topRole: { id: "100000000000000350", position: 5 } } });
    expect(plan({ channels: [{ name: "x" }] }, weak).issues).toContainEqual(expect.objectContaining({ message: expect.stringContaining("ManageChannels") }));
  });

  it("only deletes what is listed, warns about orphaned channels", () => {
    const p = plan({ delete: { channels: ["Info"] } });
    expect(p.steps).toEqual([{ op: "delete_channel", channelId: "100000000000000400", name: "Info", type: ChannelType.GuildCategory }]);
    expect(p.issues).toContainEqual(expect.objectContaining({ level: "warning", message: expect.stringContaining("カテゴリなし") }));
  });

  it("rejects deleting something the spec also declares", () => {
    expect(hasErrors(plan({ channels: [{ name: "general" }], delete: { channels: ["general"] } }))).toBe(true);
  });

  it("round-trips a server with duplicate channel names thanks to ids", () => {
    const sn = snap();
    sn.channels.push(
      { id: "100000000000000410", name: "general", type: ChannelType.GuildVoice, parentId: "100000000000000400", position: 1, overwrites: [] },
      { id: "100000000000000411", name: "general", type: ChannelType.GuildVoice, parentId: "100000000000000400", position: 2, overwrites: [] },
    );
    expect(buildPlan(sn, ServerSpecSchema.parse(exportSpec(sn)))).toEqual({ guildId: G, steps: [], issues: [] });
    const p = plan({ categories: [{ name: "Info", channels: [{ name: "general", type: "voice" }] }] }, sn);
    expect(p.issues).toContainEqual(expect.objectContaining({ level: "error", message: expect.stringContaining("IDで指定") }));
    expect(p.steps).toEqual([]);
  });

  it("renames by id", () => {
    const p = plan({
      roles: [{ id: "100000000000000300", name: "Members" }],
      categories: [{ id: "100000000000000400", name: "Information", channels: [{ id: "100000000000000401", name: "Server Rules" }] }],
    });
    expect(hasErrors(p)).toBe(false);
    expect(p.steps).toEqual([
      { op: "update_role", roleId: "100000000000000300", name: "Member", changes: { name: "Members" } },
      { op: "update_channel", channelId: "100000000000000400", name: "Info", type: ChannelType.GuildCategory, changes: { name: "Information" } },
      { op: "update_channel", channelId: "100000000000000401", name: "rules", type: ChannelType.GuildText, changes: { name: "server-rules" } },
    ]);
  });

  it("resolves overwrite targets by role id and by renamed role name", () => {
    const p = plan({
      roles: [{ id: "100000000000000300", name: "Members" }],
      channels: [{ name: "general", overwrites: [{ target: "Members", deny: ["SendMessages"] }, { target: "100000000000000300", allow: ["ViewChannel"] }] }],
    });
    expect(p.issues).toContainEqual(expect.objectContaining({ message: expect.stringContaining("重複") }));
    const ok = plan({ roles: [{ id: "100000000000000300", name: "Members" }], channels: [{ name: "general", overwrites: [{ target: "Members", deny: ["SendMessages"] }] }] });
    const step = ok.steps.find((s) => s.op === "update_channel");
    expect(step?.op === "update_channel" && step.changes.overwrites?.[0]?.target).toEqual({ kind: "role", id: "100000000000000300" });
  });

  it("errors on unknown ids and on changing a channel's type", () => {
    expect(hasErrors(plan({ channels: [{ id: "199999999999999999", name: "x" }] }))).toBe(true);
    expect(hasErrors(plan({ channels: [{ id: "100000000000000402", name: "general", type: "voice" }] }))).toBe(true);
    expect(hasErrors(plan({ roles: [{ id: "199999999999999999", name: "x" }] }))).toBe(true);
  });

  describe("with an actor (remote user)", () => {
    const admin = ALL_PERMISSIONS.toString();
    const withActor = (actor: Snapshot["actor"]) =>
      snap({ bot: { userId: "2", permissions: admin, topRole: { id: "100000000000000350", position: 10 } }, actor });

    it("blocks what the user could not do in Discord themselves", () => {
      const weak = withActor({ userId: "5", permissions: toBits(["ManageChannels"]).toString(), topRole: { id: "100000000000000360", position: 2 } });
      const p = plan({ roles: [{ name: "Mod", permissions: ["BanMembers"] }], delete: { roles: ["Owner"] } }, weak);
      const messages = p.issues.map((i) => i.message).join("\n");
      expect(messages).toContain("あなたが持っていない権限は付与できません (BanMembers)");
      expect(messages).toContain("あなたに「ロールの管理 (ManageRoles)」権限がありません");
      expect(messages).toContain("あなたの最上位ロール以上の位置にある");
    });

    it("lets the guild owner manage any role", () => {
      const owner = withActor({ userId: "1", permissions: admin, topRole: null });
      expect(hasErrors(plan({ roles: [{ name: "Member", hoist: true }] }, owner))).toBe(false);
    });
  });

  it("formats a readable preview", () => {
    const sn = snap();
    const out = formatPlan(plan({ roles: [{ name: "Staff" }], delete: { channels: ["general"] } }, sn), sn);
    expect(out).toContain("+ ロール作成「Staff」");
    expect(out).toContain("- #text削除「general」");
  });
});
