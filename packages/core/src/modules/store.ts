import { currentLang } from "../i18n";
import { guilds, moduleConfigs, tickets } from "@cordpilot/db";
import { and, desc, eq } from "drizzle-orm";
import { readAccess, type Actor, type Ctx } from "../access";
import { ticketStats } from "./ticket-stats";
import { formatDuration, TICKET_MODULE, toTicketsInput, type TicketsConfig } from "./tickets";

export async function getModuleConfig(ctx: Ctx, guildId: string, module: string): Promise<unknown> {
  const row = await ctx.db.query.moduleConfigs.findFirst({
    where: and(eq(moduleConfigs.guildId, guildId), eq(moduleConfigs.module, module)),
  });
  return row?.config ?? null;
}

export async function saveModuleConfig(ctx: Ctx, guildId: string, module: string, config: unknown) {
  if (config === null) {
    await ctx.db.delete(moduleConfigs).where(and(eq(moduleConfigs.guildId, guildId), eq(moduleConfigs.module, module)));
    return;
  }
  await ctx.db.insert(guilds).values({ id: guildId, name: guildId }).onConflictDoNothing();
  const enabled = Boolean((config as { enabled?: boolean }).enabled);
  await ctx.db
    .insert(moduleConfigs)
    .values({ guildId, module, enabled, config })
    .onConflictDoUpdate({
      target: [moduleConfigs.guildId, moduleConfigs.module],
      set: { enabled, config, updatedAt: new Date() },
    });
}

export async function getTicketsConfig(ctx: Ctx, actor: Actor, guildId: string) {
  await readAccess(ctx, actor, guildId);
  const config = (await getModuleConfig(ctx, guildId, TICKET_MODULE)) as TicketsConfig | null;
  return config ? toTicketsInput(config) : null;
}

export async function listTickets(
  ctx: Ctx,
  actor: Actor,
  guildId: string,
  status: "open" | "closed" | "all" = "open",
  limit = 100,
  offset = 0,
) {
  await readAccess(ctx, actor, guildId);
  return ctx.db
    .select({
      number: tickets.number,
      type: tickets.typeKey,
      status: tickets.status,
      channelId: tickets.channelId,
      openerId: tickets.openerId,
      claimedBy: tickets.claimedBy,
      createdAt: tickets.createdAt,
      closedAt: tickets.closedAt,
    })
    .from(tickets)
    .where(
      status === "all" ? eq(tickets.guildId, guildId) : and(eq(tickets.guildId, guildId), eq(tickets.status, status)),
    )
    .orderBy(desc(tickets.createdAt), desc(tickets.number))
    .limit(limit)
    .offset(offset);
}

export async function getTicketStats(ctx: Ctx, actor: Actor, guildId: string, days = 30) {
  await readAccess(ctx, actor, guildId);
  const stats = await ticketStats(ctx.db, guildId, days);
  const fmt = (ms: number | null) => (ms === null ? null : formatDuration(ms, currentLang()));
  return { ...stats, avgFirstResponse: fmt(stats.avgFirstResponseMs), avgResolution: fmt(stats.avgResolutionMs) };
}
