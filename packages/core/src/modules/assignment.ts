import { tickets, type Db } from "@cordpilot/db";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { AccessDenied, type Actor, type Ctx } from "../access";
import type { Plan, Step } from "../plan/types";

type Assignment = Extract<Step, { op: "assign_ticket" }>;
export async function assign(db: Omit<Db, "$client">, guild: string, step: Assignment) {
  const [ticket] = await db
    .update(tickets)
    .set({ claimedBy: step.to })
    .where(
      and(
        eq(tickets.guildId, guild),
        eq(tickets.number, step.number),
        eq(tickets.status, "open"),
        step.from === null ? isNull(tickets.claimedBy) : eq(tickets.claimedBy, step.from),
      ),
    )
    .returning();
  if (!ticket) throw new AccessDenied("チケットの状態が変わりました");
  return ticket;
}
export async function assignmentPlan(ctx: Ctx, actor: Actor, guildId: string, raw: unknown) {
  const input = z.object({ number: z.number().int().positive(), claim: z.boolean() }).parse(raw);
  if (!actor.userId) throw new AccessDenied("担当者にするDiscordユーザーがわかりません。リモート接続で使ってください");
  const row = await ctx.db.query.tickets.findFirst({
    where: and(eq(tickets.guildId, guildId), eq(tickets.number, input.number), eq(tickets.status, "open")),
  });
  if (!row || row.claimedBy !== (input.claim ? null : actor.userId)) throw new AccessDenied("担当者を確認してください");
  const plan: Plan = {
    guildId,
    issues: [],
    steps: [{ op: "assign_ticket", number: input.number, from: row.claimedBy, to: input.claim ? actor.userId : null }],
  };
  return { input, plan, before: { ...input, claim: !input.claim } };
}
