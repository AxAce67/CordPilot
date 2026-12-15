import type { Automation, Ctx } from "@cordpilot/core";
import { executions } from "@cordpilot/db";
import { and, eq } from "drizzle-orm";
export async function run(ctx: Ctx, guild: string, key: string, label: string, job: () => Promise<unknown>) {
  const [claim] = await ctx.db
    .insert(executions)
    .values({ guild, key, label, status: "running" })
    .onConflictDoNothing()
    .returning();
  if (!claim) return;
  let status = "done";
  try {
    await job();
  } catch {
    status = "failed";
  }
  await ctx.db
    .update(executions)
    .set({ status })
    .where(and(eq(executions.guild, guild), eq(executions.key, key)));
}
const next = new Map<string, number>();
export function cooling(key: string, seconds: number) {
  const now = Date.now();
  if ((next.get(key) ?? 0) > now) return true;
  if (seconds) next.set(key, now + seconds * 1000);
  return false;
}
export function pruneTimers() {
  for (const [k, time] of next) if (time <= Date.now()) next.delete(k);
}
export function payload(
  settings: Automation,
  reply: Automation["commands"][number]["reply"],
  values: Record<string, string>,
) {
  const render = (s: string) => s.replace(/\{(user|server|count|arg|ticket)\}/g, (_, key) => values[key] ?? "");
  return {
    embeds: [
      {
        title: reply.title ? render(reply.title).slice(0, 256) || undefined : undefined,
        description: render(reply.body).slice(0, 4096) || "—",
        color: parseInt(settings.profile.color.slice(1), 16),
      },
    ],
    components: reply.link
      ? [
          {
            type: 1 as const,
            components: [{ type: 2 as const, style: 5 as const, label: reply.link.label, url: reply.link.url }],
          },
        ]
      : [],
    allowedMentions: { parse: [] },
  };
}
