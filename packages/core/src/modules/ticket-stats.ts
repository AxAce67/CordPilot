import { tickets, type Db } from "@cordpilot/db";
import { and, eq, gte } from "drizzle-orm";

export interface TicketStats {
  days: number;
  open: number;
  created: number;
  closed: number;
  avgFirstResponseMs: number | null;
  avgResolutionMs: number | null;
  avgRating: number | null;
  ratings: number;
  byType: Record<string, number>;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export async function ticketStats(db: Omit<Db, "$client">, guildId: string, days = 30): Promise<TicketStats> {
  const since = new Date(Date.now() - days * 86_400_000);
  const [recent, open] = await Promise.all([
    db
      .select()
      .from(tickets)
      .where(and(eq(tickets.guildId, guildId), gte(tickets.createdAt, since))),
    db
      .select({ id: tickets.id })
      .from(tickets)
      .where(and(eq(tickets.guildId, guildId), eq(tickets.status, "open"))),
  ]);
  const closed = recent.filter((t) => t.closedAt);
  const rated = recent.flatMap((t) => (t.rating ? [t.rating] : []));
  return {
    days,
    open: open.length,
    created: recent.length,
    closed: closed.length,
    avgFirstResponseMs: avg(
      recent.flatMap((t) => (t.firstResponseAt ? [t.firstResponseAt.getTime() - t.createdAt.getTime()] : [])),
    ),
    avgResolutionMs: avg(closed.map((t) => t.closedAt!.getTime() - t.createdAt.getTime())),
    avgRating: avg(rated),
    ratings: rated.length,
    byType: recent.reduce<Record<string, number>>((acc, t) => ({ ...acc, [t.typeKey]: (acc[t.typeKey] ?? 0) + 1 }), {}),
  };
}
