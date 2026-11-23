import { createDb, guilds, runMigrations } from "@cordpilot/db";
import { Client, Events, GatewayIntentBits, type Guild } from "discord.js";
import { eq } from "drizzle-orm";

const token = process.env.DISCORD_TOKEN;
if (!token) throw new Error("DISCORD_TOKEN が設定されていません");

const db = createDb();
await runMigrations(db);

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

async function upsertGuild(g: Guild) {
  await db
    .insert(guilds)
    .values({ id: g.id, name: g.name })
    .onConflictDoUpdate({ target: guilds.id, set: { name: g.name, leftAt: null } });
}

client.once(Events.ClientReady, async (c) => {
  for (const g of c.guilds.cache.values()) await upsertGuild(g);
  console.log(`logged in as ${c.user.tag} (${c.guilds.cache.size} servers)`);
});
client.on(Events.GuildCreate, upsertGuild);
client.on(Events.GuildUpdate, (_, g) => upsertGuild(g));
client.on(Events.GuildDelete, async (g) => {
  if (!g.available) return; // outage, not a removal
  await db.update(guilds).set({ leftAt: new Date() }).where(eq(guilds.id, g.id));
});

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    await client.destroy();
    await db.$client.end();
    process.exit(0);
  });
}

await client.login(token);
