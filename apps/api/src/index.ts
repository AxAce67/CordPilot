import { serve } from "@hono/node-server";
import { deliverDue,createRest } from "@cordpilot/core";
import { createDb, runMigrations } from "@cordpilot/db";
import { getMigrations } from "better-auth/db/migration";
import pg from "pg";
import { createApp } from "./app";
import { createAuth } from "./auth";
import { loadConfig } from "./config";

const config = loadConfig();
const db = createDb();
await runMigrations(db);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const identity = createAuth(config, pool);
await (await getMigrations(identity.auth.options)).runMigrations();

const rest=createRest();
const app = createApp({ db, pool, rest, config, identity });
async function dispatch(){
 try{await deliverDue({db,rest})}catch{console.error("配信キューの処理に失敗しました")}
 finally{setTimeout(dispatch,15000).unref()}
}
const port = Number(process.env.PORT ?? 4310);
const server = serve({ fetch: app.fetch, port }, () => console.log(`CordPilot API: ${config.publicUrl} (port ${port})`));
server.once("listening",()=>void dispatch());
server.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code !== "EADDRINUSE") throw e;
  console.error(`ポート${port}は別のプログラムが使用中です。.env の PORT と PUBLIC_URL を空いているポートに変えてください`);
  process.exit(1);
});
