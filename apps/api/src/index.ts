import { serve } from "@hono/node-server";
import { createRest } from "@cordpilot/core";
import { createDb, runMigrations } from "@cordpilot/db";
import { createApp } from "./app";
import { loadConfig } from "./config";
import { createDiscordOAuth } from "./discord";

const config = loadConfig();
const db = createDb();
await runMigrations(db);

const app = createApp({ db, rest: createRest(), config, discord: createDiscordOAuth(config) });
const port = Number(process.env.PORT ?? 4310);
const server = serve({ fetch: app.fetch, port }, () => console.log(`CordPilot API: ${config.publicUrl} (port ${port})`));
server.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code !== "EADDRINUSE") throw e;
  console.error(`ポート${port}は別のプログラムが使用中です。.env の PORT と PUBLIC_URL を空いているポートに変えてください`);
  process.exit(1);
});
