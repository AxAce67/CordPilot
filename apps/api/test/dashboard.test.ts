import { AccessDenied, type Actor, type Ctx } from "@cordpilot/core";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dashboard } from "../src/dashboard";

const origin = "http://localhost:4310";
const id = "00000000-0000-4000-8000-000000000001";
const approval = { approverId: "42", channelId: "dm", messageId: "original", expiresAt: "2099-01-01T00:00:00Z" };
const pending = { id, guildId: "123", actorUserId: "42", kind: "approval_mode", status: "awaiting_approval", approval };
const find = vi.fn();
const returning = vi.fn();
const set = vi.fn(() => ({ where: () => ({ returning }) }));
let owner: string;

const core = {
  db: { query: { operations: { findFirst: find } }, update: () => ({ set }) },
  rest: {
    async get(path: string) {
      if (path === "/guilds/123") return { id: "123", owner_id: owner, features: [] };
      if (path === "/users/@me") return { id: "bot" };
      if (path.includes("/members/")) return { roles: [] };
      if (path.endsWith("/soundboard-sounds")) return { items: [] };
      return [];
    },
  },
} as unknown as Ctx;
const app = new Hono<{ Variables: { actor: Actor; userId: string } }>();
app.onError((e, c) => c.json({}, e instanceof AccessDenied ? 403 : 500));
app.use("*", async (c, next) => {
  c.set("actor", { userId: "42", source: "dashboard" });
  await next();
});
app.route("/guilds", dashboard(core, origin));
const post = (path: string, body: unknown, from = origin) =>
  app.request("/guilds/123/" + path, {
    method: "POST",
    headers: { origin: from, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const decide = (approve: boolean) => post(`operations/${id}/decision`, { approve, userId: "99", via: "dm" });

describe("guild operations", () => {
  beforeEach(() => {
    owner = "42";
    vi.clearAllMocks();
    find.mockResolvedValue(pending);
    returning.mockResolvedValue([{ id }]);
  });

  it("rejects cross-origin publication, unsafe destinations and invalid jobs", async () => {
    const channel = "123456789012345678";
    expect((await post("messages", { channel, content: "Hello" }, "https://other.invalid")).status).toBe(403);
    expect(
      (await post("messages", { channel, controls: [{ type: "link", label: "Open", url: "javascript:void(0)" }] }))
        .status,
    ).toBe(400);
    expect((await post("messages/invalid/stop", {})).status).toBe(400);
    expect((await post("messages/action", { channel, messageId: channel, action: "unknown" })).status).toBe(400);
    expect(set).not.toHaveBeenCalled();
  });

  it("refuses changes from other origins", async () => {
    expect((await post("mode", { mode: "off" }, "https://other.invalid")).status).toBe(403);
    expect(set).not.toHaveBeenCalled();
  });

  it("does not accept a dashboard approval for relaxed settings even if the body claims DM origin", async () => {
    expect((await decide(true)).status).toBe(403);
    expect(set).not.toHaveBeenCalled();
  });

  it("uses the session Discord ID on decline", async () => {
    expect(await (await decide(false)).json()).toEqual({ status: "declined" });
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ status: "declined" }));
  });

  it.each([undefined, { ...pending, actorUserId: "99" }, { ...pending, guildId: "999" }])(
    "rejects a missing, foreign or mismatched operation",
    async (op) => {
      find.mockResolvedValue(op);
      expect((await post(`operations/${id}/apply`, {})).status).toBe(403);
      expect((await post(`operations/${id}/revert`, {})).status).toBe(403);
      expect((await app.request(`/guilds/123/operations/${id}/detail`)).status).toBe(403);
      expect((await decide(false)).status).toBe(403);
      expect(set).not.toHaveBeenCalled();
    },
  );

  it("refuses operations after loss of server access", async () => {
    owner = "other";
    expect((await decide(false)).status).toBe(403);
    expect(set).not.toHaveBeenCalled();
  });

  it("reports a competing decision instead of claiming success", async () => {
    returning.mockResolvedValueOnce([]);
    expect(await (await decide(false)).json()).toMatchObject({ status: "rejected" });
  });

  it("rejects unsupported ticket status filters", async () => {
    expect((await app.request("/guilds/123/tickets/list?status=bad")).status).toBe(400);
  });

  it("checks server access before reading tickets or overview counts", async () => {
    owner = "other";
    for (const path of ["tickets/list", "operations"]) {
      expect((await app.request("/guilds/123/" + path)).status).toBe(403);
    }
  });
});

describe("management requests", () => {
  it("rejects unexpected actions and forged destructive imports", async () => {
    for (const body of [
      { kind: "structure", value: { delete: { channels: ["general"] } } },
      { kind: "timeout", value: { action: "ban", user: "123456789012345678", reason: "test" } },
      { kind: "community", value: { panels: [], joinRole: "@everyone" } },
      { kind: "assignment", value: { number: 0, claim: true } },
    ])
      expect((await post("plan", body)).status).toBe(400);
  });
  it("requires a single subject and the dashboard origin", async () => {
    expect((await post("inspect", {})).status).toBe(400);
    expect((await post("plan", { kind: "structure", value: { roles: [] } }, "https://elsewhere.invalid")).status).toBe(
      403,
    );
  });
  it("checks management permissions before reading guild data", async () => {
    owner = "other";
    for (const path of ["manage", "tickets/stats", "moderation"])
      expect((await app.request("/guilds/123/" + path)).status).toBe(403);
  });
});

it("compares both roles using one authorized snapshot", async () => {
  const guild = "100000000000000001",
    role = "100000000000000002";
  const get = vi.spyOn(core.rest, "get").mockImplementation(async (path) => {
    const url = decodeURIComponent(path);
    if (url === "/guilds/123") return { id: "123", owner_id: "42", features: [] };
    if (url === "/users/@me") return { id: "bot" };
    if (url.endsWith("/roles"))
      return [
        { id: guild, permissions: "0" },
        { id: role, permissions: "1024" },
      ];
    if (url.includes("/members/")) return { roles: [] };
    return [];
  });
  try {
    const res = await post("inspect", { left: role, role: guild });
    expect(await res.json()).toEqual([["ViewChannel"], []]);
    expect(get.mock.calls.filter(([path]) => path.endsWith("/roles"))).toHaveLength(1);
  } finally {
    get.mockRestore();
  }
});

it("rejects cross-origin reviews and malformed verification requests", async () => {
  expect((await post("reviews", { id, approve: true }, "https://other.invalid")).status).toBe(403);
  expect((await post("reviews", { id, approve: "true" })).status).toBe(400);
  expect((await post("verify", { id, token: "" })).status).toBe(400);
});
it("rejects Turnstile results for another host, action or admission", async () => {
  vi.stubEnv("TURNSTILE_SECRET_KEY", "fixture");
  try {
    for (const patch of [
      { hostname: "other.invalid" },
      { action: "other" },
      { cdata: "another" },
      { success: false },
    ]) {
      vi.stubGlobal("fetch", async () =>
        Response.json({ hostname: "localhost", action: "admission", cdata: id, success: true, ...patch }),
      );
      expect((await post("verify", { id, token: "fixture" })).status).toBe(403);
    }
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

describe("channel visibility preview", () => {
  const role = "100000000000000002",
    member = "100000000000000003";
  it("requires exactly one subject and current server access", async () => {
    expect((await post("view-as", { member, role })).status).toBe(400);
    expect((await post("view-as", { role }, "https://other.invalid")).status).toBe(403);
    owner = "other";
    expect((await post("view-as", { role })).status).toBe(403);
  });
  it("applies member overrides after roles and omits categories", async () => {
    const get = vi.spyOn(core.rest, "get").mockImplementation(async (path) => {
      const url = decodeURIComponent(path);
      if (url === "/guilds/123") return { id: "123", owner_id: "42", features: [] };
      if (url === "/users/@me") return { id: "bot" };
      if (url.endsWith("/roles"))
        return [
          { id: "123", name: "@everyone", permissions: "0" },
          { id: role, name: "Team", permissions: "1024" },
        ];
      if (url.includes("/members/")) return { roles: [role], user: { username: "Test" } };
      if (url.endsWith("/channels"))
        return [
          {
            id: "1",
            name: "Private",
            type: 0,
            permission_overwrites: [{ id: member, type: 1, deny: "1024", allow: "0" }],
          },
          {
            id: "2",
            name: "General",
            type: 0,
            permission_overwrites: [{ id: member, type: 1, deny: "0", allow: "2048" }],
          },
          { id: "3", name: "Group", type: 4 },
        ];
      return [];
    });
    try {
      expect(await (await post("view-as", { role })).json()).toMatchObject({
        channels: [
          { id: "1", readOnly: true },
          { id: "2", readOnly: true },
        ],
      });
      expect(await (await post("view-as", { member })).json()).toEqual({
        who: "Test",
        channels: [{ id: "2", readOnly: false }],
      });
    } finally {
      get.mockRestore();
    }
  });
});
