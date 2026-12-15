import { planChannelCopy, type Snapshot } from "../src";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  waitForOperation,
  AccessDenied,
  decideApproval,
  getApprovalMode,
  getOperation,
  startApply,
  type Ctx,
} from "../src";
import { loadAccess, loadSnapshot } from "../src/access";

vi.mock("../src/access", async (original) => ({
  ...(await original<typeof import("../src/access")>()),
  loadSnapshot: vi.fn(),
  loadAccess: vi.fn(),
}));

const dm = { via: "dm", userId: "42", channelId: "dm", messageId: "original" } as const;
const actor = { userId: "42", source: "mcp" } as const;
const approval = { approverId: "42", channelId: "dm", messageId: "original", expiresAt: "2099-01-01T00:00:00Z" };
const op = { id: "op", guildId: "g", actorUserId: "42", source: "mcp", status: "awaiting_approval", approval };
const find = vi.fn();
const set = vi.fn(() => ({ where: () => ({ returning: async () => [{ id: op.id }] }) }));
const ctx = { db: { query: { operations: { findFirst: find } }, update: () => ({ set }) } } as unknown as Ctx;

describe("operation authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    find.mockResolvedValue(op);
  });

  it.each([{ userId: "other" }, { channelId: "other" }, { messageId: "other" }])(
    "requires the actual approval recipient, channel and message",
    async (change) => {
      expect(await decideApproval(ctx, op.id, { ...dm, ...change }, true)).toMatchObject({
        ok: false,
        forbidden: true,
      });
      expect(loadSnapshot).not.toHaveBeenCalled();
      expect(set).not.toHaveBeenCalled();
    },
  );

  it("keeps local operations bound to the specified DM approver", async () => {
    find.mockResolvedValueOnce({ ...op, actorUserId: null });
    expect(await decideApproval(ctx, op.id, dm, false)).toMatchObject({ status: "declined" });
    expect(loadSnapshot).toHaveBeenCalledWith(ctx, { ...actor, userId: null }, "g");
  });

  it("cannot start an operation waiting for consent through MCP", async () => {
    expect(await startApply(ctx, actor, op.id)).toMatchObject({ status: "rejected" });
    expect(set).not.toHaveBeenCalled();
  });

  it("expires old approvals without starting a plan", async () => {
    find.mockResolvedValueOnce({ ...op, approval: { ...approval, expiresAt: "2000-01-01T00:00:00Z" } });
    expect(await decideApproval(ctx, op.id, dm, true)).toMatchObject({ ok: false });
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ status: "superseded" }));
  });

  it("rechecks current permissions before returning details or settings", async () => {
    vi.mocked(loadAccess).mockRejectedValueOnce(new AccessDenied()).mockRejectedValueOnce(new AccessDenied());
    await expect(getOperation(ctx, actor, op.id)).rejects.toThrow(AccessDenied);
    await expect(getApprovalMode(ctx, actor, op.guildId)).rejects.toThrow(AccessDenied);
  });
  it("rechecks access after waiting for completion", async () => {
    vi.mocked(loadAccess).mockRejectedValueOnce(new AccessDenied());
    await expect(waitForOperation(ctx, actor, op.id, 100)).rejects.toThrow(AccessDenied);
  });
  it("does not disclose another actor or guild's operation", async () => {
    await expect(getOperation(ctx, { ...actor, userId: "other" }, op.id)).rejects.toThrow(AccessDenied);
    await expect(getOperation(ctx, actor, { id: op.id, guildId: "other" })).rejects.toThrow(AccessDenied);
    expect(loadAccess).not.toHaveBeenCalled();
  });
  it("rejects a competing operation before loading Discord resources", async () => {
    const db = {
      ...ctx.db,
      transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ execute: async () => [{ locked: false }] }),
    };
    find.mockResolvedValueOnce({ ...op, status: "planned" });
    vi.clearAllMocks();
    expect(await startApply({ ...ctx, db } as Ctx, actor, op.id)).toMatchObject({ status: "rejected" });
    expect(loadSnapshot).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });
});

describe("channel copies", () => {
  const source = "100000000000000001";
  const guildId = "100000000000000002";
  const parent = "100000000000000003";
  const member = "100000000000000004";
  const fixture = {
    guild: { id: guildId, ownerId: "42", features: [], raw: {} },
    bot: { userId: "2", permissions: "8", topRole: null },
    roles: [{ id: guildId, name: "@everyone", permissions: "0" }],
    channels: [
      { id: parent, type: 4, name: "Staff", raw: {}, position: 0, parentId: null, overwrites: [] },
      {
        id: source,
        type: 0,
        name: "team",
        parentId: parent,
        raw: { topic: "News" },
        position: 1,
        overwrites: [
          { id: guildId, type: 0, allow: "0", deny: "1024" },
          { id: member, type: 1, allow: "1024", deny: "0" },
        ],
      },
    ],
    emojis: [],
    stickers: [],
    sounds: [],
    automod: [],
    widget: { enabled: false, channelId: null },
  } as unknown as Snapshot;
  it("keeps the original category, topic and member-specific access", async () => {
    vi.mocked(loadSnapshot).mockResolvedValueOnce(fixture);
    const db = { insert: () => ({ values: () => ({ returning: async () => [{ id: "new" }] }) }) };
    const copy = await planChannelCopy({ db } as unknown as Ctx, actor, guildId, {
      channel: source,
      name: "team-copy",
    });
    expect(copy.plan.steps).toContainEqual(
      expect.objectContaining({
        op: "create_channel",
        name: "team-copy",
        parent: { kind: "existing", id: parent },
        body: expect.objectContaining({ topic: "News" }),
        overwrites: expect.arrayContaining([
          expect.objectContaining({ target: { kind: "member", id: member } }),
          expect.objectContaining({ deny: "1024" }),
        ]),
      }),
    );
    expect(copy.plan.steps.some((s) => s.op === "update_channel")).toBe(false);
  });
  it("refuses missing sources and normalized name collisions before writing", async () => {
    for (const input of [
      { channel: member, name: "missing" },
      { channel: source, name: "TEAM" },
    ]) {
      vi.mocked(loadSnapshot).mockResolvedValueOnce(fixture);
      await expect(planChannelCopy(ctx, actor, guildId, input)).rejects.toThrow(AccessDenied);
    }
  });
});
