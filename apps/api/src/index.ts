import { serve } from "@hono/node-server";
import { backgroundSettled, runDeliveries, createRest, t } from "@cordpilot/core";
import { createDb, runMigrations } from "@cordpilot/db";
import { getMigrations } from "better-auth/db/migration";
import { setTimeout } from "node:timers/promises";
import pg from "pg";
import { createApp } from "./app";
import { createAuth } from "./auth";
import { loadConfig } from "./config";

const REQUEST_DRAIN_MS = 30_000;

const config = loadConfig();
const db = createDb();
await runMigrations();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
// Without a listener, an idle connection dropped by a database restart ends the process.
pool.on("error", (e) => console.error("idle database connection lost", e.message));
const identity = createAuth(config, pool);
await (await getMigrations(identity.auth.options)).runMigrations();

const rest = createRest();
const app = createApp({ db, pool, rest, config, identity });
const port = Number(process.env.PORT ?? 4310);
const server = serve({ fetch: app.fetch, port }, () =>
  console.log(`CordPilot API: ${config.publicUrl} (port ${port})`),
);
server.once("listening", () => runDeliveries({ db, rest }, console.error));
server.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code !== "EADDRINUSE") throw e;
  console.error(
    t("Port {port} is in use by another program. Change PORT and PUBLIC_URL in .env to a free port", { port }),
  );
  process.exit(1);
});

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.once(sig, async () => {
    const closed = new Promise((resolve) => server.close(resolve));
    // Open event streams never end by themselves.
    await Promise.race([closed, setTimeout(REQUEST_DRAIN_MS)]);
    await backgroundSettled();
    process.exit(0);
  });
}
