import {
  backgroundSettled,
  safeFailure,
  t,
  census,
  expireAdmissions,
  expireApprovals,
  createRest,
  matchLang,
  withLang,
} from "@cordpilot/core";
import { automate } from "./automation";
import { customCommand } from "./automation/commands";
import { roomInteraction } from "./automation/voice";
import { protect } from "./security/runtime";
import { communityEvent, roleInteraction } from "./community";
import { createDb, guilds, runMigrations } from "@cordpilot/db";
import { observe } from "./activity";
import { ActivityType, Partials, Client, Events, type Guild } from "discord.js";
import { eq } from "drizzle-orm";
import { handleApproval } from "./approvals";
import { registerCommands } from "./commands";
import { giveawayInteraction, giveaways } from "./giveaways";
import { heartbeat } from "./heartbeat";
import { levelCommand, levels } from "./levels";
import { measure } from "./stats";
import { detectCapabilities } from "./intents";
import { handleTicketInteraction } from "./tickets/interactions";
import { TicketRuntime } from "./tickets/runtime";

const SWEEP_MS = 60_000;
const PANEL_STATS_MS = 10 * 60_000;

const token = process.env.DISCORD_TOKEN;
if (!token) throw new Error(t("DISCORD_TOKEN is not set"));

const db = createDb();
await runMigrations();

const core = { db, rest: createRest(token) };
const caps = await detectCapabilities(core.rest);
const site = new URL(process.env.PUBLIC_URL || "http://localhost").host;
const client = new Client({
  intents: caps.intents,
  partials: [Partials.Message],
  presence: site.startsWith("localhost")
    ? undefined
    : { activities: [{ name: site, state: site, type: ActivityType.Custom }] },
});
protect(client, core, (m, raid) => communityEvent(core, m, "welcome", raid));
observe(client, core);
automate(core, client);
giveaways(core, client);
levels(core, client);
const flushCounts = measure(core, client);
const ticketRuntime = new TicketRuntime(client, db, caps);

client.on(Events.InteractionCreate, (interaction) => {
  const lang = matchLang(interaction.locale) ?? "en";
  void withLang(lang, async () => {
    if (interaction.isChatInputCommand() && interaction.commandName !== "ticket" && interaction.inCachedGuild())
      return (await levelCommand(core, interaction)) || customCommand(core, interaction);
    if (await giveawayInteraction(core, interaction)) return;
    if (await roomInteraction(core, interaction)) return;
    if (await roleInteraction(core, interaction)) return;
    if (interaction.isButton() && (await handleApproval(core, interaction))) return;
    await handleTicketInteraction(ticketRuntime, interaction);
  }).catch((e) => console.error("interaction failed", safeFailure(e)));
});

client.on(
  Events.GuildMemberRemove,
  (m) => void communityEvent(core, m, "leave").catch(() => console.error("leave event failed")),
);
client.on(Events.MessageCreate, (message) => ticketRuntime.noteActivity(message));
client.on(
  Events.GuildMemberRemove,
  (member) => void ticketRuntime.onMemberLeave(member.guild.id, member.id).catch((e) => console.error(safeFailure(e))),
);
client.on(
  Events.ChannelDelete,
  (channel) => void ticketRuntime.onChannelGone(channel.id).catch((e) => console.error(safeFailure(e))),
);
client.on(
  Events.ThreadDelete,
  (thread) => void ticketRuntime.onChannelGone(thread.id).catch((e) => console.error(safeFailure(e))),
);
client.on(Events.ThreadUpdate, (before, after) => {
  if (!before.archived && after.archived)
    void ticketRuntime.onThreadArchived(after.id).catch((e) => console.error(safeFailure(e)));
});

async function upsertGuild(g: Guild) {
  await db
    .insert(guilds)
    .values({ id: g.id, name: g.name })
    .onConflictDoUpdate({ target: guilds.id, set: { name: g.name, leftAt: null } });
}

client.once(Events.ClientReady, async (c) => {
  heartbeat(c, db);
  for (const g of c.guilds.cache.values()) await upsertGuild(g);
  const sweep = () => {
    void expireAdmissions(core).catch(() => console.error("admission cleanup failed"));
    void expireApprovals(core).catch(() => console.error("approval cleanup failed"));
  };
  sweep();
  setInterval(sweep, SWEEP_MS);
  const sample = async () => {
    for (const g of c.guilds.cache.values()) if (g.available) await census(core, g.id, g.memberCount);
  };
  const snapshot = () => void sample().catch(() => console.error("census failed"));
  snapshot();
  setInterval(snapshot, 3600000);
  await registerCommands(c);
  await ticketRuntime.init();
  setInterval(
    () => void ticketRuntime.sweep().catch((e) => console.error("ticket sweep failed", safeFailure(e))),
    SWEEP_MS,
  );
  const refreshAllPanels = () => {
    for (const id of c.guilds.cache.keys())
      void ticketRuntime.refreshPanels(id).catch((e) => console.error("panel refresh failed", safeFailure(e)));
  };
  refreshAllPanels();
  setInterval(refreshAllPanels, PANEL_STATS_MS);
  const missing = [!caps.members && "Server Members", !caps.messageContent && "Message Content"].filter(Boolean);
  console.log(
    `logged in as ${c.user.tag} (${c.guilds.cache.size} servers)${missing.length ? ` — intents off: ${missing.join(", ")}` : ""}`,
  );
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
    await flushCounts();
    await backgroundSettled();
    await db.$client.end();
    process.exit(0);
  });
}

await client.login(token);
