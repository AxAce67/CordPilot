import { describe, expect, it } from "vitest";
import {
  ALL_PERMISSIONS,
  buildMemberPlan,
  expandSelectors,
  MemberActionsSchema,
  MemberSelectorSchema,
  selectMembers,
  toBits,
  type Snapshot,
  type TargetMember,
} from "../src";

const id = (n: number) => `1000000000000${String(n).padStart(5, "0")}`;
const G = id(0);
const OWNER_USER = id(1);
const ALICE = id(10);
const BOB = id(11);
const ADMIN_USER = id(12);
const STRANGER = id(13);

const role = (n: number, name: string, position: number, permissions = "0") => ({
  id: id(n),
  name,
  color: 0,
  hoist: false,
  mentionable: false,
  permissions,
  position,
  managed: false,
  unicodeEmoji: null,
});

const snap = (actor?: Snapshot["actor"]): Snapshot => ({
  guild: { id: G, name: "Test", ownerId: OWNER_USER, features: [], raw: {} },
  bot: { userId: "2", permissions: ALL_PERMISSIONS.toString(), topRole: { id: id(350), position: 5 } },
  ...(actor !== undefined ? { actor } : {}),
  roles: [
    role(0, "@everyone", 0),
    role(300, "Member", 1),
    role(301, "Mod", 3),
    role(302, "Admin", 4, toBits(["Administrator"]).toString()),
    role(303, "Senior", 8),
  ],
  channels: [{ id: id(500), name: "Lounge", type: 2, parentId: null, position: 0, raw: {}, overwrites: [] }],
  emojis: [],
  stickers: [],
  automod: [],
  welcomeScreen: null,
  onboarding: null,
  sounds: [],
  widget: { enabled: false, channelId: null },
});

const target = (userId: string, roles: string[] | null, extra: Partial<TargetMember> = {}): TargetMember => ({
  userId,
  username: `u${userId.slice(-2)}`,
  member: roles && { roles, nick: null, timedOutUntil: null },
  banned: false,
  ...extra,
});

const targets = new Map([
  [OWNER_USER, target(OWNER_USER, [])],
  [ALICE, target(ALICE, [id(300)])],
  [BOB, target(BOB, [id(303)])],
  [ADMIN_USER, target(ADMIN_USER, [id(302)])],
  [STRANGER, target(STRANGER, null, { banned: true })],
]);

const plan = (actions: unknown, sn = snap()) => buildMemberPlan(sn, targets, MemberActionsSchema.parse(actions));
const messages = (p: ReturnType<typeof plan>) => p.issues.map((i) => i.message).join("\n");

describe("buildMemberPlan", () => {
  it("adds and removes roles, skipping no-ops", () => {
    const p = plan([
      { action: "add_roles", user: ALICE, roles: ["Mod", "Member"] },
      { action: "remove_roles", user: ALICE, roles: ["Member"] },
    ]);
    expect(p.issues).toEqual([]);
    expect(p.steps.map((s) => s.op)).toEqual(["add_member_role", "remove_member_role"]);
  });

  it("refuses roles at or above the bot, and members above the bot", () => {
    expect(messages(plan([{ action: "add_roles", user: ALICE, roles: ["Senior"] }]))).toContain(
      "Botの最上位ロール以上",
    );
    expect(messages(plan([{ action: "kick", user: BOB }]))).toContain("Botの最上位ロール以上");
  });

  it("never targets the owner, and never times out administrators", () => {
    expect(messages(plan([{ action: "set_nickname", user: OWNER_USER, nickname: "x" }]))).toContain("サーバーオーナー");
    expect(messages(plan([{ action: "timeout", user: ADMIN_USER, minutes: 10 }]))).toContain("管理者");
  });

  it("keeps timeout duration relative so the plan stays comparable", () => {
    const p = plan([{ action: "timeout", user: ALICE, minutes: 60, reason: "spam" }]);
    expect(p.steps).toEqual([
      { op: "update_member", userId: ALICE, user: "u10 (" + ALICE + ")", body: {}, timeoutMinutes: 60, reason: "spam" },
    ]);
  });

  it("bans non-members by ID and unbans only banned users", () => {
    const p = plan([
      { action: "ban", user: STRANGER },
      { action: "unban", user: STRANGER },
      { action: "unban", user: ALICE },
    ]);
    expect(p.steps.map((s) => s.op)).toEqual(["ban_member", "unban_member"]);
    expect(messages(p)).toContain("BANされていない");
    expect(messages(plan([{ action: "kick", user: STRANGER }]))).toContain("メンバーではありません");
  });

  it("resolves voice channels for moves", () => {
    expect(plan([{ action: "move_voice", user: ALICE, channel: "Lounge" }]).steps).toEqual([
      { op: "update_member", userId: ALICE, user: `u10 (${ALICE})`, body: { channel_id: id(500) } },
    ]);
  });

  it("applies the acting user's hierarchy and permissions too", () => {
    const actor = {
      userId: id(20),
      permissions: toBits(["ManageRoles"]).toString(),
      topRole: { id: id(301), position: 3 },
    };
    const m = messages(
      plan(
        [
          { action: "add_roles", user: ALICE, roles: ["Admin"] },
          { action: "kick", user: ALICE },
        ],
        snap(actor),
      ),
    );
    expect(m).toContain("あなたの最上位ロール以上");
    expect(m).toContain("あなたに「メンバーをキック (KickMembers)」権限がありません");
  });
});

describe("member selectors", () => {
  const m = (n: number, roles: string[], joined: string, bot = false) => ({
    user: { id: id(n), username: `u${n}`, bot },
    roles,
    joined_at: joined,
    nick: null,
  });
  const all = [
    m(1, [], "2024-01-01T00:00:00Z"),
    m(10, [id(300)], "2024-06-01T00:00:00Z"),
    m(11, [id(303)], "2024-06-01T00:00:00Z"),
    m(12, [id(302)], "2025-01-01T00:00:00Z"),
    m(30, [], "2025-06-01T00:00:00Z"),
    m(31, [], "2025-06-01T00:00:00Z", true),
  ] as never[];

  it("filters by roles, join date and bots", () => {
    const ids = (sel: unknown) =>
      selectMembers(snap(), all, MemberSelectorSchema.parse(sel)).map((x: { user: { id: string } }) => x.user.id);
    expect(ids({ noRoles: true })).toEqual([id(1), id(30)]);
    expect(ids({ noRoles: true, includeBots: true })).toEqual([id(1), id(30), id(31)]);
    expect(ids({ hasRole: ["Member", "Senior"] })).toEqual([id(10), id(11)]);
    expect(ids({ lacksRole: ["Member"], joinedBefore: "2025-01-01T00:00:00Z" })).toEqual([id(1), id(11)]);
  });

  it("expands into per-member actions, skipping the owner and members the bot cannot moderate", () => {
    const { actions, notes } = expandSelectors(
      snap(),
      all,
      MemberActionsSchema.parse([{ action: "kick", select: { joinedBefore: "2025-12-01T00:00:00Z" } }]),
    );
    expect(actions.map((a) => "user" in a && a.user)).toEqual([id(10), id(12), id(30)]);
    expect(notes.join()).toContain("1人を除外");
  });

  it("does not time out administrators picked by a selector", () => {
    const { actions } = expandSelectors(
      snap(),
      all,
      MemberActionsSchema.parse([{ action: "timeout", minutes: 5, select: { hasRole: ["Admin"] } }]),
    );
    expect(actions).toEqual([]);
  });
});
