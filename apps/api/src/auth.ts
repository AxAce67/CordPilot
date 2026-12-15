import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import type { Pool } from "pg";
import type { Config } from "./config";

export function createAuth(config: Config, pool: Pool) {
  const resource = `${config.publicUrl}/mcp`;
  const auth = betterAuth({
    appName: "CordPilot",
    baseURL: config.publicUrl,
    basePath: "/api/auth",
    secret: config.authSecret,
    database: pool,
    trustedOrigins: [config.publicUrl],
    socialProviders: {
      discord: { clientId: config.discordClientId, clientSecret: config.discordClientSecret, scope: ["guilds"] },
    },
    session: { expiresIn: 60 * 60 * 24 * 30 },
    account: { encryptOAuthTokens: true },
    advanced: { cookiePrefix: "cordpilot" },
    plugins: [
      jwt(),
      mcp({
        loginPage: "/login",
        consentPage: "/consent",
        resource,
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        // Desktop clients (Claude Code, Codex, …) register http://localhost callbacks without declaring a native app.
        clientRegistrationDefaultApplicationType: "infer",
      }),
      cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    ],
  });
  return { auth, resource, resourceMetadata: `${config.publicUrl}/.well-known/oauth-protected-resource/mcp` };
}

export type Identity = ReturnType<typeof createAuth>;
