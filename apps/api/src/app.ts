import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { AccessDenied, type Actor, type Ctx } from "@cordpilot/core";
import { discordTokens, oauthTokens, type Db } from "@cordpilot/db";
import { createMcpServer } from "@cordpilot/mcp-server";
import { and, eq, gt } from "drizzle-orm";
import { Hono } from "hono";
import type { Config } from "./config";
import { decrypt, encrypt, sha256 } from "./crypto";
import type { DiscordOAuth } from "./discord";
import { oauthRoutes } from "./oauth";

export interface Deps {
  db: Db;
  rest: Ctx["rest"];
  config: Config;
  discord: DiscordOAuth;
}

export function createApp(deps: Deps) {
  const { db, config, discord } = deps;
  const core: Ctx = { db, rest: deps.rest };
  const app = new Hono<{ Variables: { userId: string } }>();

  const userGuilds = (userId: string) => async () => {
    const row = await db.query.discordTokens.findFirst({ where: eq(discordTokens.userId, userId) });
    if (!row) throw new AccessDenied("Discordの認証情報がありません。再ログインしてください");
    let accessToken = decrypt(config.encryptionKey, row.accessToken);
    if (row.expiresAt.getTime() < Date.now() + 60_000) {
      const t = await discord.refresh(decrypt(config.encryptionKey, row.refreshToken)).catch(() => {
        throw new AccessDenied("Discordの認証が切れています。再ログインしてください");
      });
      accessToken = t.accessToken;
      await db
        .update(discordTokens)
        .set({
          accessToken: encrypt(config.encryptionKey, t.accessToken),
          refreshToken: encrypt(config.encryptionKey, t.refreshToken),
          expiresAt: new Date(Date.now() + t.expiresIn * 1000),
        })
        .where(eq(discordTokens.userId, userId));
    }
    return discord.getUserGuilds(accessToken);
  };

  app.get("/healthz", (c) => c.text("ok"));
  app.route("/", oauthRoutes(deps));

  app.use("/mcp", async (c, next) => {
    const token = c.req.header("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    const row =
      token &&
      (await db.query.oauthTokens.findFirst({
        where: and(eq(oauthTokens.tokenHash, sha256(token)), eq(oauthTokens.kind, "access"), gt(oauthTokens.expiresAt, new Date())),
      }));
    if (!row) {
      c.header(
        "WWW-Authenticate",
        `Bearer error="invalid_token", resource_metadata="${config.publicUrl}/.well-known/oauth-protected-resource/mcp"`,
      );
      return c.json({ error: "invalid_token" }, 401);
    }
    c.set("userId", row.userId);
    await next();
  });

  app.all("/mcp", async (c) => {
    const userId = c.get("userId");
    const actor: Actor = { userId, source: "mcp", userGuilds: userGuilds(userId) };
    const server = createMcpServer(core, actor);
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    return transport.handleRequest(c.req.raw);
  });

  return app;
}
