import { heartbeats, type Db } from "@cordpilot/db";
import { Status, type Client } from "discord.js";
import { sql } from "drizzle-orm";

const BEAT_MS = 30_000;

export function heartbeat(client: Client, db: Db) {
  const beat = async () => {
    // client.isReady() stays true after a disconnect; the shard status does not.
    if (!client.ws.shards.size || client.ws.shards.some((s) => s.status !== Status.Ready)) return;
    await db
      .insert(heartbeats)
      .values({ service: "bot" })
      .onConflictDoUpdate({ target: heartbeats.service, set: { at: sql`now()` } });
  };
  const run = () => void beat().catch(() => console.error("heartbeat failed"));
  run();
  setInterval(run, BEAT_MS);
}
