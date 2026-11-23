import { randomBytes } from "node:crypto";
import type { Ctx } from "@cordpilot/core";
import { createDb, runMigrations } from "@cordpilot/db";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { randomToken, sha256 } from "../src/crypto";
import type { DiscordOAuth } from "../src/discord";

const BASE = "http://localhost:3000";
const REDIRECT = "http://localhost:4567/callback";

const discord: DiscordOAuth = {
  authorizeUrl: (state) => `https://discord.test/authorize?state=${state}`,
  exchangeCode: async () => ({ accessToken: "discord-access", refreshToken: "discord-refresh", expiresIn: 3600 }),
  refresh: async () => ({ accessToken: "discord-access-2", refreshToken: "discord-refresh-2", expiresIn: 3600 }),
  getUser: async () => ({ id: "900000000000000001", username: "tester" }),
  getUserGuilds: async () => [],
};

describe.skipIf(!process.env.DATABASE_URL)("OAuth + remote MCP", () => {
  const db = createDb();
  const app = createApp({
    db,
    rest: {} as Ctx["rest"],
    config: { publicUrl: BASE, discordClientId: "x", discordClientSecret: "x", encryptionKey: randomBytes(32) },
    discord,
  });
  const form = (body: Record<string, string>, cookie?: string) => ({
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...(cookie ? { Cookie: cookie } : {}) },
    body: new URLSearchParams(body).toString(),
  });
  const mcp = (token: string | undefined, body: object) =>
    app.request("/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...body }),
    });

  async function authorize(clientId: string, verifier: string) {
    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: REDIRECT,
      code_challenge: sha256(verifier),
      code_challenge_method: "S256",
      state: "client-state",
      resource: `${BASE}/mcp`,
    });
    const page = await app.request(`/authorize?${params}`);
    expect(page.status).toBe(200);
    const cookie = page.headers.get("set-cookie")!.split(";")[0]!;
    const id = (await page.text()).match(/name="id" value="([^"]+)"/)![1]!;
    return { cookie, id };
  }

  let clientId: string;
  beforeAll(async () => {
    await runMigrations(db);
    const res = await app.request("/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_name: "Test Client", redirect_uris: [REDIRECT] }),
    });
    expect(res.status).toBe(201);
    clientId = ((await res.json()) as { client_id: string }).client_id;
  });

  it("advertises metadata and challenges unauthenticated MCP requests", async () => {
    const meta = (await (await app.request("/.well-known/oauth-protected-resource/mcp")).json()) as { resource: string };
    expect(meta.resource).toBe(`${BASE}/mcp`);
    const res = await mcp(undefined, { method: "tools/list" });
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("resource_metadata=");
    expect((await mcp("bogus", { method: "tools/list" })).status).toBe(401);
  });

  it("rejects non-loopback http redirect URIs and unknown redirect URIs", async () => {
    const bad = await app.request("/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ redirect_uris: ["http://evil.example/cb"] }),
    });
    expect(bad.status).toBe(400);
    const res = await app.request(`/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent("https://evil.example/cb")}`);
    expect(res.status).toBe(400);
  });

  it("requires the consent cookie (no cross-site consent)", async () => {
    const { id } = await authorize(clientId, randomToken());
    const res = await app.request("/authorize/consent", form({ id, action: "approve" }));
    expect(res.status).toBe(400);
  });

  it("runs the full flow: consent → Discord → code → tokens → MCP → refresh", async () => {
    const verifier = randomToken();
    const { cookie, id } = await authorize(clientId, verifier);

    const consent = await app.request("/authorize/consent", form({ id, action: "approve" }, cookie));
    expect(consent.status).toBe(302);
    expect(consent.headers.get("location")).toBe(`https://discord.test/authorize?state=${id}`);

    const callback = await app.request(`/oauth/discord/callback?code=dc&state=${id}`, { headers: { Cookie: cookie } });
    const back = new URL(callback.headers.get("location")!);
    expect(`${back.origin}${back.pathname}`).toBe(REDIRECT);
    expect(back.searchParams.get("state")).toBe("client-state");
    const code = back.searchParams.get("code")!;

    const exchange = { grant_type: "authorization_code", code, client_id: clientId, redirect_uri: REDIRECT };
    const tokenRes = await app.request("/token", form({ ...exchange, code_verifier: verifier }));
    expect(tokenRes.status).toBe(200);
    const tokens = (await tokenRes.json()) as { access_token: string; refresh_token: string };

    const replay = await app.request("/token", form({ ...exchange, code_verifier: verifier }));
    expect(replay.status).toBe(400);

    const init = await mcp(tokens.access_token, {
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } },
    });
    expect(init.status).toBe(200);
    const list = await mcp(tokens.access_token, { method: "tools/list" });
    const names = ((await list.json()) as { result: { tools: { name: string }[] } }).result.tools.map((t) => t.name);
    expect(names).toContain("plan_server_changes");

    const refresh = { grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: clientId };
    expect((await app.request("/token", form(refresh))).status).toBe(200);
    expect((await app.request("/token", form(refresh))).status).toBe(400);
  });

  it("rejects a wrong PKCE verifier", async () => {
    const { cookie, id } = await authorize(clientId, randomToken());
    await app.request("/authorize/consent", form({ id, action: "approve" }, cookie));
    const callback = await app.request(`/oauth/discord/callback?code=dc&state=${id}`, { headers: { Cookie: cookie } });
    const code = new URL(callback.headers.get("location")!).searchParams.get("code")!;
    const res = await app.request(
      "/token",
      form({ grant_type: "authorization_code", code, client_id: clientId, redirect_uri: REDIRECT, code_verifier: randomToken() }),
    );
    expect(res.status).toBe(400);
  });
});
