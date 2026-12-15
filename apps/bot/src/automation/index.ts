import { readAutomation, scheduledBackup, type Automation, type Ctx } from "@cordpilot/core";
import { executions, moduleConfigs } from "@cordpilot/db";
import { and, eq, lt } from "drizzle-orm";
import { Events, type Client } from "discord.js";
import { notifyEvents } from "./events";
import { cleanRooms, voiceChange } from "./voice";
import { syncCommands } from "./commands";
import { onKeyword, onMember, scheduled } from "./workflows";
import { pruneTimers } from "./run";
export function automate(ctx: Ctx, client: Client) {
  const cache = new Map<string, Automation>();
  const versions = new Map<string, number>();
  const fail = () => console.error("Automation event failed");
  let running = false,
    last = 0;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const now = new Date(),
        maintenance = +now - last >= 300000;
      if (maintenance) {
        pruneTimers();
        await ctx.db
          .delete(executions)
          .where(and(eq(executions.status, "cooldown"), lt(executions.created, new Date(+now - 86400000))));
        await ctx.db
          .update(executions)
          .set({ status: "interrupted" })
          .where(and(eq(executions.status, "running"), lt(executions.created, new Date(+now - 15 * 60000))));
        await ctx.db.delete(executions).where(lt(executions.created, new Date(+now - 30 * 86400000)));
        last = +now;
      }
      const rows = await ctx.db
        .select({ guild: moduleConfigs.guildId, updated: moduleConfigs.updatedAt })
        .from(moduleConfigs)
        .where(eq(moduleConfigs.module, "automation"));
      for (const { guild, updated } of rows) {
        const g = client.guilds.cache.get(guild);
        if (!g?.available) continue;
        const changed = versions.get(guild) !== +updated;
        const c = changed ? await readAutomation(ctx, guild).catch(fail) : cache.get(guild);
        if (!c) continue;
        versions.set(guild, +updated);
        cache.set(guild, c);
        await scheduled(ctx, g, c, now).catch(fail);
        await notifyEvents(ctx, g, c, now).catch(fail);
        if (maintenance || changed) await syncCommands(ctx, g, c).catch(fail);
        if (maintenance || changed) {
          await cleanRooms(ctx, g).catch(fail);
          await scheduledBackup(ctx, guild, c, now).catch(fail);
        }
      }
    } finally {
      running = false;
    }
  };
  client.once(Events.ClientReady, () => {
    void tick().catch(fail);
    setInterval(() => void tick().catch(fail), 30000).unref();
  });
  client.on(Events.GuildMemberAdd, (m) => {
    if (cache.get(m.guild.id)?.workflowsOn) void onMember(ctx, m).catch(fail);
  });
  client.on(Events.GuildMemberUpdate, (old, m) => {
    if (cache.get(m.guild.id)?.workflowsOn)
      void onMember(
        ctx,
        m,
        [...m.roles.cache.keys()].filter((k) => !old.roles.cache.has(k)),
      ).catch(fail);
  });
  client.on(Events.MessageCreate, (m) => {
    const c = cache.get(m.guildId ?? "");
    if (c?.workflowsOn) void onKeyword(ctx, m, c).catch(fail);
  });
  client.on(Events.VoiceStateUpdate, (a, b) => {
    if (cache.has(b.guild.id)) void voiceChange(ctx, a, b).catch(fail);
  });
}
