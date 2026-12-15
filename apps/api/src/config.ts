import { t } from "@cordpilot/core";
import { fileURLToPath } from "node:url";

export interface Config {
  publicUrl: string;
  authSecret: string;
  discordClientId: string;
  discordClientSecret: string;
  webDist: string;
  statusUrl?: string;
}

export function loadConfig(env = process.env): Config {
  const required = (name: string) => {
    const v = env[name];
    if (!v) throw new Error(t("{name} is not set", { name }));
    return v;
  };
  return {
    publicUrl: (env.PUBLIC_URL ?? "http://localhost:4310").replace(/\/+$/, ""),
    authSecret: required("BETTER_AUTH_SECRET"),
    discordClientId: required("DISCORD_CLIENT_ID"),
    discordClientSecret: required("DISCORD_CLIENT_SECRET"),
    webDist: env.WEB_DIST ?? fileURLToPath(new URL("../../web/dist", import.meta.url)),
    statusUrl: env.STATUS_URL?.replace(/\/+$/, "") || undefined,
  };
}
