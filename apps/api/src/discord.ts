import type { UserGuild } from "@cordpilot/core";
import type { Config } from "./config";

export interface DiscordTokenSet {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface DiscordOAuth {
  authorizeUrl(state: string): string;
  exchangeCode(code: string): Promise<DiscordTokenSet>;
  refresh(refreshToken: string): Promise<DiscordTokenSet>;
  getUser(accessToken: string): Promise<{ id: string; username: string }>;
  getUserGuilds(accessToken: string): Promise<UserGuild[]>;
}

const API = "https://discord.com/api/v10";

export function createDiscordOAuth(config: Config): DiscordOAuth {
  const redirectUri = `${config.publicUrl}/oauth/discord/callback`;

  const tokenRequest = async (params: Record<string, string>): Promise<DiscordTokenSet> => {
    const res = await fetch(`${API}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: config.discordClientId, client_secret: config.discordClientSecret, ...params }),
    });
    if (!res.ok) throw new Error(`Discord token request failed: ${res.status} ${await res.text()}`);
    const t = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number };
    return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresIn: t.expires_in };
  };

  const get = async <T>(path: string, accessToken: string): Promise<T> => {
    const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) throw new Error(`Discord GET ${path} failed: ${res.status}`);
    return (await res.json()) as T;
  };

  return {
    authorizeUrl: (state) =>
      `https://discord.com/oauth2/authorize?${new URLSearchParams({
        client_id: config.discordClientId,
        response_type: "code",
        redirect_uri: redirectUri,
        scope: "identify guilds",
        state,
      })}`,
    exchangeCode: (code) => tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
    refresh: (refreshToken) => tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken }),
    getUser: (accessToken) => get("/users/@me", accessToken),
    getUserGuilds: (accessToken) => get("/users/@me/guilds", accessToken),
  };
}
