import { describe, expect, it } from "vitest";
import {
  channelPermissions,
  fromBits,
  guildPermissions,
  toBits,
  whoCan,
  type SnapChannel,
  type Snapshot,
} from "../src";

const id = (n: number) => `1000000000000${String(n).padStart(5, "0")}`;
const G = id(0);
const MEMBER = id(300);
const MOD = id(301);
const ADMIN = id(302);
const role = (n: number, name: string, perms: string[]) => ({
  id: id(n),
  name,
  color: 0,
  hoist: false,
  mentionable: false,
  permissions: toBits(perms as never).toString(),
  position: n,
  managed: false,
  unicodeEmoji: null,
});
const ow = (target: string, type: 0 | 1, allow: string[], deny: string[]) => ({
  id: target,
  type,
  allow: toBits(allow as never).toString(),
  deny: toBits(deny as never).toString(),
});

const staff: SnapChannel = {
  id: id(400),
  name: "staff",
  type: 0,
  parentId: null,
  position: 0,
  raw: {},
  overwrites: [
    ow(G, 0, [], ["ViewChannel"]),
    ow(MOD, 0, ["ViewChannel", "SendMessages"], []),
    ow(MEMBER, 0, [], ["SendMessages"]),
    ow(id(10), 1, ["ViewChannel"], []),
  ],
};
const snap = {
  guild: { id: G, name: "T", ownerId: id(1), features: [], raw: {} },
  roles: [
    role(0, "@everyone", ["ViewChannel", "SendMessages", "AttachFiles"]),
    role(300, "Member", []),
    role(301, "Mod", ["KickMembers"]),
    role(302, "Admin", ["Administrator"]),
  ],
  channels: [staff],
} as unknown as Snapshot;
const can = (subject: Parameters<typeof channelPermissions>[1]) => fromBits(channelPermissions(snap, subject, staff));

describe("effective permissions", () => {
  it("applies @everyone, then role, then member overwrites", () => {
    expect(can({ roleIds: [] })).toEqual([]);
    expect(can({ roleIds: [MOD] })).toContain("ViewChannel");
    expect(can({ userId: id(10), roleIds: [] })).toContain("ViewChannel");
  });

  it("combines role overwrites so an allow from one role beats a deny from another", () => {
    expect(can({ roleIds: [MOD, MEMBER] })).toContain("SendMessages");
    const memberView: SnapChannel = {
      ...staff,
      overwrites: [...staff.overwrites, ow(id(303), 0, ["ViewChannel"], [])],
    };
    expect(fromBits(channelPermissions(snap, { roleIds: [MEMBER, id(303)] }, memberView))).not.toContain(
      "SendMessages",
    );
  });

  it("drops message-dependent permissions without SendMessages", () => {
    const withoutSend: SnapChannel = { ...staff, overwrites: [ow(G, 0, [], ["SendMessages"])] };
    const perms = fromBits(channelPermissions(snap, { roleIds: [] }, withoutSend));
    expect(perms).toContain("ViewChannel");
    expect(perms).not.toContain("AttachFiles");
  });

  it("gives administrators and the owner everything regardless of overwrites", () => {
    expect(can({ roleIds: [ADMIN] })).toContain("ManageGuild");
    expect(can({ userId: id(1), roleIds: [] })).toContain("BanMembers");
    expect(fromBits(guildPermissions(snap, { roleIds: [MOD] }))).toContain("KickMembers");
  });

  it("lists who can view a channel", () => {
    expect(whoCan(snap, staff, toBits(["ViewChannel"]))).toEqual({
      channel: "staff",
      everyone: false,
      roles: ["Mod"],
      administratorRoles: ["Admin"],
      members: [`member:${id(10)}`],
    });
  });
});
