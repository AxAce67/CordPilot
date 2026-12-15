import { connectedApps } from "./apps";
import { invalid, protect, requestLimit } from "./http";
import { requireMcpAuth } from "@better-auth/mcp";
import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  AccessDenied,
  listGuilds,
  revalidating,
  type Actor,
  type Ctx,
  type UserGuild,
  isLang,
  matchLang,
  saveUserLang,
  t,
  userLang,
  withLang,
  type Lang,
} from "@cordpilot/core";
import type { Db } from "@cordpilot/db";
import { createMcpServer } from "@cordpilot/mcp-server";
import { Hono } from "hono";
import { compress } from "hono/compress";
import type { Pool } from "pg";
import type { Identity } from "./auth";
import type { Config } from "./config";
import { dashboard } from "./dashboard";
import { statusRoutes } from "./status";
import { serveWeb } from "./web";

interface Deps {
  db: Db;
  pool: Pool;
  rest: Ctx["rest"];
  config: Config;
  identity: Identity;
}

const USER_GUILDS_TTL_MS = 60_000;

type Env = {
  Variables: { actor: Actor; userId: string; lang: Lang | null; profile: { name: string; image?: string | null } };
};

function actorResolver({ pool, identity: { auth } }: Deps) {
  const discordAccountOf = async (userId: string) =>
    (
      await pool.query<{ id: string; accountId: string }>(
        `select id, "accountId" from "account" where "userId" = $1 and "providerId" = 'discord' limit 1`,
        [userId],
      )
    ).rows[0];

  const fetchUserGuilds = async (userId: string, accountRowId: string): Promise<UserGuild[]> => {
    const token = await auth.api.getAccessToken({ body: { accountId: accountRowId, userId } }).catch(() => null);
    if (!token?.accessToken) throw new AccessDenied(t("Your Discord sign-in has expired. Please sign in again"));
    const res = await fetch("https://discord.com/api/v10/users/@me/guilds", {
      headers: { Authorization: `Bearer ${token.accessToken}` },
    });
    if (!res.ok) throw new AccessDenied(t("Could not get your servers from Discord. Please sign in again"));
    return (await res.json()) as UserGuild[];
  };
  // Only used to list servers; every operation re-checks permissions through the bot.
  const recent = revalidating<UserGuild[]>(USER_GUILDS_TTL_MS, 600_000, 1000);
  const userGuilds = (userId: string, accountRowId: string, fresh: boolean) => () =>
    recent(userId, () => fetchUserGuilds(userId, accountRowId), fresh ? 0 : undefined);

  async function actorFor(userId: string, source: Actor["source"], fresh = false): Promise<Actor | null> {
    const account = await discordAccountOf(userId);
    return account && /^\d{1,20}$/.test(account.accountId)
      ? { userId: account.accountId, source, fresh, userGuilds: userGuilds(userId, account.id, fresh) }
      : null;
  }

  return actorFor;
}

function remoteMcp(
  { pool, identity: { auth, resource, resourceMetadata } }: Deps,
  core: Ctx,
  actorFor: ReturnType<typeof actorResolver>,
) {
  const limit = requestLimit();
  const unauthorized = (description: string) =>
    new Response(JSON.stringify({ error: "invalid_token", error_description: description }), {
      status: 401,
      headers: {
        "content-type": "application/json",
        "www-authenticate": `Bearer error="invalid_token", resource_metadata="${resourceMetadata}"`,
      },
    });

  const mcp = requireMcpAuth(
    auth,
    async (request, claims) => {
      const userId = typeof claims.sub === "string" ? claims.sub : "";
      const clientId = claims.azp ?? claims.client_id;
      if (!userId || typeof clientId !== "string" || !clientId) return unauthorized("missing identity");
      const blocked = limit(userId);
      if (blocked) return blocked;
      // Access tokens are signed and live for a while; a revoked app must stop working at once.
      const consent = await pool.query(`select 1 from "oauthConsent" where "userId" = $1 and "clientId" = $2 limit 1`, [
        userId,
        clientId,
      ]);
      if (!consent.rowCount) return unauthorized("access was revoked");
      const actor = await actorFor(userId, "mcp");
      if (!actor) return unauthorized("no Discord account is linked");
      const lang = (await userLang(core, actor.userId)) ?? "en";
      const server = createMcpServer(core, actor);
      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      await server.connect(transport);
      return withLang(lang, () => transport.handleRequest(request));
    },
    { resource },
  );
  return mcp;
}

export function createApp(deps: Deps) {
  const { pool, config } = deps;
  const { auth, resource } = deps.identity;
  const core: Ctx = { db: deps.db, rest: deps.rest };
  const app = new Hono<Env>();

  protect(app, config.publicUrl);
  const actorFor = actorResolver(deps);
  const mcp = remoteMcp(deps, core, actorFor);
  const limit = requestLimit();
  app.route("/", statusRoutes(pool, config.statusUrl));

  const asMetadata = oauthProviderAuthServerMetadata(auth);
  for (const path of [
    "/.well-known/oauth-authorization-server",
    "/.well-known/oauth-authorization-server/api/auth",
    "/.well-known/openid-configuration",
    "/.well-known/openid-configuration/api/auth",
  ])
    app.get(path, (c) => asMetadata(c.req.raw));
  for (const path of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"])
    app.get(path, (c) => auth.handler(c.req.raw));
  app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

  app.all("/mcp", (c) => mcp(c.req.raw));

  app.get("/api/public/config", (c) =>
    c.json({ discordClientId: config.discordClientId, mcpUrl: resource, status: Boolean(config.statusUrl) }),
  );
  app.get("/api/public/oauth-client", async (c) => {
    const r = await pool.query<{ name: string | null; uri: string | null; icon: string | null }>(
      `select name, uri, icon from "oauthClient" where "clientId" = $1`,
      [c.req.query("client_id") ?? ""],
    );
    const row = r.rows[0];
    return row
      ? c.json({ name: row.name || c.req.query("client_id"), uri: row.uri, icon: row.icon })
      : c.json({ error: "not_found" }, 404);
  });

  const api = new Hono<Env>();
  api.use("*", compress({ threshold: 2048 }));
  api.use("*", async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ error: "unauthorized" }, 401);
    const blocked = limit(session.user.id);
    if (blocked) return blocked;
    const actor = await actorFor(session.user.id, "dashboard", c.req.header("cache-control")?.includes("no-cache"));
    c.set("profile", { name: session.user.name, image: session.user.image });
    if (!actor) return c.json({ error: "unauthorized" }, 401);
    c.set("actor", actor);
    c.set("userId", session.user.id);
    const saved = await userLang(core, actor.userId);
    c.set("lang", saved);
    await withLang(saved ?? matchLang(c.req.header("accept-language")) ?? "en", next);
  });
  api.get("/me", (c) => c.json({ ...c.get("profile"), discordId: c.get("actor").userId, lang: c.get("lang") }));
  api.put("/me/language", async (c) => {
    const { lang } = await c.req.json<{ lang?: unknown }>().catch(() => ({ lang: undefined }));
    if (!isLang(lang)) return invalid(c);
    await saveUserLang(core, c.get("actor").userId!, lang);
    return c.json({ ok: true });
  });
  api.route("/apps", connectedApps(pool));
  api.get("/guilds", async (c) => c.json(await listGuilds(core, c.get("actor"))));
  api.route("/guilds", dashboard(core, config.publicUrl));
  app.route("/api/v1", api);

  app.get("*", serveWeb(config.webDist, config.publicUrl));
  return app;
}
