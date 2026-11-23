import { createRest, decideApproval, waitForOperation } from "@cordpilot/core";
import { createDb, guilds, runMigrations } from "@cordpilot/db";
import { Client, Events, GatewayIntentBits, type ButtonInteraction, type Guild } from "discord.js";
import { eq } from "drizzle-orm";

const token = process.env.DISCORD_TOKEN;
if (!token) throw new Error("DISCORD_TOKEN が設定されていません");

const db = createDb();
await runMigrations(db);

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const core = { db, rest: createRest(token) };

async function handleApproval(interaction: ButtonInteraction, operationId: string, approve: boolean) {
  await interaction.deferUpdate();
  const result = await decideApproval(core, operationId, interaction.user.id, approve);
  const embed = interaction.message.embeds[0]?.toJSON() ?? {};
  const finish = (color: number, content: string) => interaction.editReply({ content, embeds: [{ ...embed, color }], components: [] });
  if (!result.ok) {
    if (result.message.startsWith("承認できるのは")) return interaction.followUp({ content: result.message });
    return finish(0x99aab5, result.message);
  }
  if (result.status === "declined") return finish(0xed4245, "却下しました。適用していません。");
  await finish(0x5865f2, result.message);
  const op = await waitForOperation(core, result.actor, operationId, Number.POSITIVE_INFINITY);
  if (op.status === "applied") return finish(0x57f287, [`✅ ${op.progress.total}件を適用しました。`, ...op.outputs].join("\n"));
  return finish(0xed4245, `❌ ${op.progress.done}/${op.progress.total}件で失敗しました: ${op.error}`);
}

client.on(Events.InteractionCreate, (interaction) => {
  if (!interaction.isButton()) return;
  const [prefix, action, operationId] = interaction.customId.split(":");
  if (prefix !== "cp" || !operationId) return;
  handleApproval(interaction, operationId, action === "approve").catch((e) => console.error("approval failed", e));
});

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
