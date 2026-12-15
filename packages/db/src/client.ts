import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = ReturnType<typeof createDb>;

export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is not set");
  // NOTICEs default to stdout, which would corrupt the MCP stdio stream.
  const client = postgres(url, { onnotice: () => {} });
  return drizzle(client, { schema });
}

const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

export async function runMigrations(url = process.env.DATABASE_URL): Promise<void> {
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    // The bot and the API start together and would otherwise race to create the same tables.
    await client`select pg_advisory_lock(7461626)`;
    await migrate(drizzle(client), { migrationsFolder });
  } finally {
    await client.end();
  }
}
