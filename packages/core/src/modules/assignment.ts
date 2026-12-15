import { t } from "../i18n";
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
  if (!ticket) throw new AccessDenied(t("The state of the ticket changed"));
  return ticket;
}
export async function assignmentPlan(ctx: Ctx, actor: Actor, guildId: string, raw: unknown) {
  const input = z.object({ number: z.number().int().positive(), claim: z.boolean() }).parse(raw);
  if (!actor.userId)
    throw new AccessDenied(t("It is not known which Discord user should handle this. Use the remote connection"));
  const row = await ctx.db.query.tickets.findFirst({
    where: and(eq(tickets.guildId, guildId), eq(tickets.number, input.number), eq(tickets.status, "open")),
  });
  if (!row || row.claimedBy !== (input.claim ? null : actor.userId))
    throw new AccessDenied(t("Check who should handle the ticket"));
  const plan: Plan = {
    guildId,
    issues: [],
    steps: [{ op: "assign_ticket", number: input.number, from: row.claimedBy, to: input.claim ? actor.userId : null }],
  };
  return { input, plan, before: { ...input, claim: !input.claim } };
}
