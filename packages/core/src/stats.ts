import { dailyMembers, hourlyActivity as h } from "@cordpilot/db";
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { PermissionFlagsBits as P } from "discord-api-types/v10";
import { readAccess, type Actor, type Ctx } from "./access";
import { canUseChannel } from "./effective";
import { has } from "./permissions";
import { HOUR_MS, DAY_MS, jstDay, jstMidnight } from "./util";

const KEEP_DAYS = 180;
const TEXT_TYPES = [0, 5, 15];

export interface ActivityCount {
  guild: string;
  channel: string;
  messages: number;
  voiceMinutes: number;
}

export async function recordCounts(ctx: Ctx, counts: ActivityCount[], now = Date.now()) {
  if (!counts.length) return;
  const hour = new Date(Math.floor(now / HOUR_MS) * HOUR_MS);
  await ctx.db
    .insert(h)
    .values(counts.map((c) => ({ ...c, hour })))
    .onConflictDoUpdate({
      target: [h.guild, h.hour, h.channel],
      set: {
        messages: sql`${h.messages} + excluded.messages`,
        voiceMinutes: sql`${h.voiceMinutes} + excluded.voice_minutes`,
      },
    });
}

export async function pruneCounts(ctx: Ctx) {
  await ctx.db.delete(h).where(lt(h.hour, new Date(Date.now() - KEEP_DAYS * DAY_MS)));
}

const messages = sql<number>`coalesce(sum(${h.messages}), 0)::int`;
const voiceMinutes = sql<number>`coalesce(sum(${h.voiceMinutes}), 0)::int`;
const local = sql`(${h.hour} at time zone 'Asia/Tokyo')`;

export async function serverStats(ctx: Ctx, actor: Actor, guildId: string, days: 7 | 30 | 90) {
  const snap = await readAccess(ctx, actor, guildId);
  const from = jstMidnight(Date.now() - (days - 1) * DAY_MS);
  const before = new Date(+from - days * DAY_MS);
  const admin = !snap.actor || has(BigInt(snap.actor.permissions), P.Administrator);
  const visible = snap.channels.filter((c) => canUseChannel(snap, c.id));
  const mine = and(
    eq(h.guild, guildId),
    admin
      ? undefined
      : inArray(
          h.channel,
          visible.map((c) => c.id),
        ),
  );
  const current = and(mine, gte(h.hour, from));
  const day = sql<string>`to_char(${local}, 'YYYY-MM-DD')`;
  const weekday = sql<number>`extract(dow from ${local})::int`;
  const hour = sql<number>`extract(hour from ${local})::int`;

  const [members, daily, byChannel, hours, [previous], [first]] = await Promise.all([
    ctx.db
      .select({
        day: dailyMembers.day,
        size: dailyMembers.size,
        joins: dailyMembers.joins,
        leaves: dailyMembers.leaves,
      })
      .from(dailyMembers)
      .where(and(eq(dailyMembers.guild, guildId), gte(dailyMembers.day, jstDay(+from))))
      .orderBy(dailyMembers.day),
    ctx.db
      .select({ day, messages, voiceMinutes })
      .from(h)
      .where(current)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    ctx.db.select({ id: h.channel, messages, voiceMinutes }).from(h).where(current).groupBy(h.channel),
    ctx.db
      .select({ weekday, hour, messages, voiceMinutes })
      .from(h)
      .where(current)
      .groupBy(sql`1`, sql`2`),
    ctx.db
      .select({ messages, voiceMinutes })
      .from(h)
      .where(and(mine, gte(h.hour, before), lt(h.hour, from))),
    ctx.db
      .select({ at: sql<string | null>`min(${h.hour})` })
      .from(h)
      .where(eq(h.guild, guildId)),
  ]);

  const used = new Set(byChannel.map((c) => c.id));
  const names = new Map(snap.channels.map((c) => [c.id, c.name]));
  const since = first?.at ? new Date(first.at) : null;
  const total = (key: "messages" | "voiceMinutes") => daily.reduce((n, d) => n + d[key], 0);
  return {
    days,
    from: jstDay(+from),
    since: since?.toISOString() ?? null,
    members,
    daily,
    totals: { messages: total("messages"), voiceMinutes: total("voiceMinutes") },
    // Comparing with a period that was only partly recorded would look like growth.
    previous: since && since <= before ? previous! : null,
    channels: byChannel
      .map((c) => ({ ...c, name: names.get(c.id) ?? null }))
      .sort((a, b) => b.messages + b.voiceMinutes - a.messages - a.voiceMinutes),
    quiet: visible.filter((c) => TEXT_TYPES.includes(c.type) && !used.has(c.id)).map(({ id, name }) => ({ id, name })),
    hours,
  };
}
export type ServerStats = Awaited<ReturnType<typeof serverStats>>;
