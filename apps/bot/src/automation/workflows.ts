import { matchesAge, readAutomation, type Automation, type Ctx, type Workflow } from "@cordpilot/core";
import { tickets, executions } from "@cordpilot/db";
import { and, eq, isNull, lte, notExists, sql } from "drizzle-orm";

import type { Guild, GuildMember, Message } from "discord.js";
import { cooling, payload, run } from "./run";

type Event = { key: string; member?: GuildMember; message?: Message; ticket?: number };
async function execute(ctx: Ctx, g: Guild, c: Automation, r: Workflow, e: Event) {
  const a = r.action;
  if (a.type === "review") return;
  await run(ctx, g.id, r.name + ":" + e.key, r.name, async () => {
    const body = payload(c, a.reply, {
      user: e.member?.user.username ?? e.message?.author.username ?? "",
      server: g.name,
      count: String(g.memberCount),
      ticket: e.ticket ? String(e.ticket) : "",
    });
    if (a.type === "dm" && e.member) return e.member.send(body);
    if (a.type === "reply" && e.message)
      return e.message.reply({ ...body, allowedMentions: { parse: [], repliedUser: false } });
    if (a.type === "post") {
      const channel = await g.channels.fetch(a.channel);
      if (channel?.isSendable()) return channel.send(body);
    }
    throw Error("Unavailable destination");
  });
}
export async function onMember(ctx: Ctx, m: GuildMember, added?: string[]) {
  if (m.user.bot || added?.length === 0) return;
  const c = await readAutomation(ctx, m.guild.id);
  if (!c.workflowsOn) return;
  for (const r of c.rules) {
    if (!r.enabled) continue;
    const t = r.trigger;
    if (
      added
        ? t.type === "role" && added.includes(t.role)
        : t.type === "join" && matchesAge(t.hours, Date.now() - m.user.createdTimestamp)
    ) {
      if (added && cooling(m.guild.id + r.name + m.id, 60)) continue;
      await execute(ctx, m.guild, c, r, {
        key: (added ? "role:" + Date.now() : "join:" + m.joinedTimestamp) + ":" + m.id,
        member: m,
      });
    }
  }
}
export async function onKeyword(ctx: Ctx, m: Message, c: Automation) {
  if (!m.guild || m.author.bot || m.webhookId || !m.content || !c.workflowsOn) return;
  for (const r of c.rules) {
    const t = r.trigger;
    if (
      !r.enabled ||
      t.type !== "keyword" ||
      m.channelId !== t.channel ||
      !m.content.toLowerCase().includes(t.keyword.toLowerCase())
    )
      continue;
    if (!cooling(m.guild.id + r.name + m.author.id, 15)) await execute(ctx, m.guild, c, r, { key: m.id, message: m });
  }
}
export function weekSlot(now: Date, weekday: number, time: string) {
  const local = new Date(+now + 9 * 3600000);
  const [hours, minutes] = time.split(":").map(Number);
  const delta =
    ((local.getUTCDay() - weekday) * 1440 +
      local.getUTCHours() * 60 +
      local.getUTCMinutes() -
      hours! * 60 -
      minutes! +
      10080) %
    10080;
  return delta < 5 ? new Date(+local - delta * 60000).toISOString().slice(0, 10) : null;
}
export async function scheduled(ctx: Ctx, g: Guild, c: Automation, now: Date) {
  if (!c.workflowsOn) return;
  for (const r of c.rules) {
    if (!r.enabled) continue;
    const t = r.trigger;
    if (t.type === "weekly") {
      const slot = weekSlot(now, t.weekday, t.time);
      if (slot) await execute(ctx, g, c, r, { key: slot });
    }
    if (t.type === "ticket") {
      const due = await ctx.db
        .select({ number: tickets.number, id: tickets.id })
        .from(tickets)
        .where(
          and(
            eq(tickets.guildId, g.id),
            eq(tickets.status, "open"),
            isNull(tickets.firstResponseAt),
            sql`${tickets.createdAt} > ${new Date(+now - 30 * 86400000).toISOString()}::timestamptz`,
            lte(tickets.createdAt, new Date(+now - t.minutes * 60000)),
            notExists(
              ctx.db
                .select({ key: executions.key })
                .from(executions)
                .where(
                  and(eq(executions.guild, g.id), eq(executions.key, sql`${r.name + ":"} || ${tickets.id}::text`)),
                ),
            ),
          ),
        )
        .limit(20);
      for (const ticket of due) await execute(ctx, g, c, r, { key: ticket.id, ticket: ticket.number });
    }
  }
}
