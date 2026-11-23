import { discordTokens, oauthAuthorizations, oauthClients, oauthTokens, users } from "@cordpilot/db";
import { and, eq, isNull, lt } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { html } from "hono/html";
import { z } from "zod";
import { encrypt, hmac, randomToken, safeEqual, sha256 } from "./crypto";
import type { Deps } from "./app";

const AUTHORIZATION_TTL_MS = 10 * 60_000;
const CODE_TTL_MS = 5 * 60_000;
const ACCESS_TTL_S = 60 * 60;
const REFRESH_TTL_S = 30 * 24 * 60 * 60;
const CONSENT_COOKIE = "cp_consent";

const RegisterSchema = z.object({
  redirect_uris: z.array(z.string()).min(1),
  client_name: z.string().max(200).optional(),
});

function isAllowedRedirect(uri: string): boolean {
  try {
    const url = new URL(uri);
    if (url.hash) return false;
    if (url.protocol === "https:") return true;
    return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch {
    return false;
  }
}

function redirectWith(uri: string, params: Record<string, string | null | undefined>): string {
  const url = new URL(uri);
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  return url.toString();
}

export function oauthRoutes({ db, config, discord }: Deps) {
  const app = new Hono();
  const base = config.publicUrl;
  const resource = `${base}/mcp`;
  const after = (ms: number) => new Date(Date.now() + ms);

  // Binds an authorization to the browser that saw the consent page (blocks cross-site consent forgery).
  const consentValue = (id: string) => hmac(config.encryptionKey, `consent:${id}`);
  const hasConsentCookie = (c: Context, id: string) => {
    const v = getCookie(c, CONSENT_COOKIE);
    return v !== undefined && safeEqual(v, consentValue(id));
  };

  const protectedResource = (c: Context) =>
    c.json({ resource, authorization_servers: [base], bearer_methods_supported: ["header"] });
  app.get("/.well-known/oauth-protected-resource", protectedResource);
  app.get("/.well-known/oauth-protected-resource/mcp", protectedResource);

  app.get("/.well-known/oauth-authorization-server", (c) =>
    c.json({
      issuer: base,
      authorization_endpoint: `${base}/authorize`,
      token_endpoint: `${base}/token`,
      registration_endpoint: `${base}/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
    }),
  );

  app.post("/register", async (c) => {
    const parsed = RegisterSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid_client_metadata" }, 400);
    const { redirect_uris, client_name } = parsed.data;
    if (!redirect_uris.every(isAllowedRedirect)) return c.json({ error: "invalid_redirect_uri" }, 400);
    const id = randomToken();
    await db.insert(oauthClients).values({ id, name: client_name ?? null, redirectUris: redirect_uris });
    return c.json(
      {
        client_id: id,
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_name,
        redirect_uris,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      },
      201,
    );
  });

  app.get("/authorize", async (c) => {
    const q = c.req.query();
    const client = q.client_id ? await db.query.oauthClients.findFirst({ where: eq(oauthClients.id, q.client_id) }) : undefined;
    if (!client || !q.redirect_uri || !client.redirectUris.includes(q.redirect_uri))
      return c.text("不正なクライアント、またはリダイレクトURIです", 400);
    const fail = (error: string) => c.redirect(redirectWith(q.redirect_uri!, { error, state: q.state }));
    if (q.response_type !== "code" || !q.code_challenge || q.code_challenge_method !== "S256") return fail("invalid_request");
    if (q.resource && q.resource.replace(/\/+$/, "") !== resource) return fail("invalid_target");

    await db.delete(oauthAuthorizations).where(lt(oauthAuthorizations.expiresAt, new Date()));
    const id = randomToken();
    await db.insert(oauthAuthorizations).values({
      id,
      clientId: client.id,
      redirectUri: q.redirect_uri,
      codeChallenge: q.code_challenge,
      clientState: q.state ?? null,
      resource: q.resource ?? null,
      expiresAt: after(AUTHORIZATION_TTL_MS),
    });

    setCookie(c, CONSENT_COOKIE, consentValue(id), {
      httpOnly: true,
      sameSite: "Lax",
      secure: base.startsWith("https:"),
      path: "/",
      maxAge: AUTHORIZATION_TTL_MS / 1000,
    });
    c.header("X-Frame-Options", "DENY");
    c.header("Content-Security-Policy", "frame-ancestors 'none'");
    return c.html(html`<!doctype html>
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>CordPilot</title>
          <style>
            body { font-family: system-ui, sans-serif; max-width: 28rem; margin: 4rem auto; padding: 0 1rem; line-height: 1.6; }
            code { background: #8882; padding: 0 .3em; border-radius: 4px; }
            button { font-size: 1rem; padding: .5rem 1.2rem; margin-right: .5rem; }
          </style>
        </head>
        <body>
          <h1>CordPilotへのアクセス許可</h1>
          <p><strong>${client.name ?? "名前のないアプリ"}</strong> が、あなたのDiscordアカウントでCordPilotを操作しようとしています。</p>
          <p>許可後の戻り先: <code>${new URL(q.redirect_uri).host}</code></p>
          <p>心当たりがない場合は拒否してください。</p>
          <form method="post" action="/authorize/consent">
            <input type="hidden" name="id" value="${id}" />
            <button name="action" value="approve">Discordでログインして許可</button>
            <button name="action" value="deny">拒否</button>
          </form>
        </body>
      </html>`);
  });

  const pendingAuthorization = async (c: Context, id: string | undefined) => {
    if (!id || !hasConsentCookie(c, id)) return undefined;
    const row = await db.query.oauthAuthorizations.findFirst({ where: eq(oauthAuthorizations.id, id) });
    return row && !row.userId && row.expiresAt > new Date() ? row : undefined;
  };

  app.post("/authorize/consent", async (c) => {
    const body = await c.req.parseBody();
    const row = await pendingAuthorization(c, typeof body.id === "string" ? body.id : undefined);
    if (!row) return c.text("認可リクエストが無効か期限切れです。最初からやり直してください", 400);
    if (body.action !== "approve") {
      await db.delete(oauthAuthorizations).where(eq(oauthAuthorizations.id, row.id));
      return c.redirect(redirectWith(row.redirectUri, { error: "access_denied", state: row.clientState }));
    }
    return c.redirect(discord.authorizeUrl(row.id));
  });

  app.get("/oauth/discord/callback", async (c) => {
    const { code, state, error } = c.req.query();
    const row = await pendingAuthorization(c, state);
    if (!row) return c.text("認可リクエストが無効か期限切れです。最初からやり直してください", 400);
    deleteCookie(c, CONSENT_COOKIE, { path: "/" });
    if (error || !code) {
      await db.delete(oauthAuthorizations).where(eq(oauthAuthorizations.id, row.id));
      return c.redirect(redirectWith(row.redirectUri, { error: "access_denied", state: row.clientState }));
    }

    const tokens = await discord.exchangeCode(code);
    const user = await discord.getUser(tokens.accessToken);
    await db
      .insert(users)
      .values({ id: user.id, username: user.username })
      .onConflictDoUpdate({ target: users.id, set: { username: user.username, updatedAt: new Date() } });
    const stored = {
      accessToken: encrypt(config.encryptionKey, tokens.accessToken),
      refreshToken: encrypt(config.encryptionKey, tokens.refreshToken),
      expiresAt: after(tokens.expiresIn * 1000),
    };
    await db
      .insert(discordTokens)
      .values({ userId: user.id, ...stored })
      .onConflictDoUpdate({ target: discordTokens.userId, set: stored });

    const authCode = randomToken();
    await db
      .update(oauthAuthorizations)
      .set({ userId: user.id, codeHash: sha256(authCode), expiresAt: after(CODE_TTL_MS) })
      .where(and(eq(oauthAuthorizations.id, row.id), isNull(oauthAuthorizations.userId)));
    return c.redirect(redirectWith(row.redirectUri, { code: authCode, state: row.clientState }));
  });

  const issueTokens = async (clientId: string, userId: string) => {
    await db.delete(oauthTokens).where(lt(oauthTokens.expiresAt, new Date()));
    const access = randomToken();
    const refresh = randomToken();
    await db.insert(oauthTokens).values([
      { tokenHash: sha256(access), kind: "access", clientId, userId, expiresAt: after(ACCESS_TTL_S * 1000) },
      { tokenHash: sha256(refresh), kind: "refresh", clientId, userId, expiresAt: after(REFRESH_TTL_S * 1000) },
    ]);
    return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_S, refresh_token: refresh };
  };

  app.post("/token", async (c) => {
    c.header("Cache-Control", "no-store");
    const body = await c.req.parseBody();
    const str = (k: string) => (typeof body[k] === "string" ? (body[k] as string) : undefined);
    const invalidGrant = () => c.json({ error: "invalid_grant" }, 400);
    const clientId = str("client_id");
    if (!clientId) return c.json({ error: "invalid_request" }, 400);

    if (str("grant_type") === "authorization_code") {
      const code = str("code");
      const verifier = str("code_verifier");
      if (!code || !verifier) return c.json({ error: "invalid_request" }, 400);
      const [row] = await db.delete(oauthAuthorizations).where(eq(oauthAuthorizations.codeHash, sha256(code))).returning();
      if (
        !row?.userId ||
        row.expiresAt < new Date() ||
        row.clientId !== clientId ||
        row.redirectUri !== str("redirect_uri") ||
        !safeEqual(sha256(verifier), row.codeChallenge)
      )
        return invalidGrant();
      return c.json(await issueTokens(clientId, row.userId));
    }

    if (str("grant_type") === "refresh_token") {
      const refresh = str("refresh_token");
      if (!refresh) return c.json({ error: "invalid_request" }, 400);
      const [row] = await db
        .delete(oauthTokens)
        .where(and(eq(oauthTokens.tokenHash, sha256(refresh)), eq(oauthTokens.kind, "refresh")))
        .returning();
      if (!row || row.expiresAt < new Date() || row.clientId !== clientId) return invalidGrant();
      return c.json(await issueTokens(clientId, row.userId));
    }

    return c.json({ error: "unsupported_grant_type" }, 400);
  });

  return app;
}
