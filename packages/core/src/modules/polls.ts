import { guilds, polls } from "@cordpilot/db";
import { DiscordAPIError } from "@discordjs/rest";
import { PermissionFlagsBits as P, Routes, type APIMessage, type APIPoll } from "discord-api-types/v10";
import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { readAccess, type Actor, type Ctx } from "../access";
import { canUseChannel } from "../effective";
import type { Step } from "../plan/types";
import { DAY_MS } from "../util";

const KEEP_DAYS = 60;

export function pollResults(poll: APIPoll) {
  const votes = new Map(poll.results?.answer_counts.map((a) => [a.id, a.count]));
  return {
    question: poll.question.text ?? "",
    ends: poll.expiry,
    ended: poll.results?.is_finalized || Date.parse(poll.expiry ?? "") <= Date.now(),
    answers: poll.answers.map((a) => ({ text: a.poll_media.text ?? "", votes: votes.get(a.answer_id) ?? 0 })),
  };
}

export async function createPoll(ctx: Ctx, guild: string, step: Extract<Step, { op: "create_poll" }>) {
  const message = (await ctx.rest.post(Routes.channelMessages(step.channelId), {
    body: { poll: step.body },
  })) as APIMessage;
  await ctx.db.insert(guilds).values({ id: guild, name: guild }).onConflictDoNothing();
  await ctx.db.insert(polls).values({ message: message.id, guild, channel: step.channelId });
  return { id: message.id };
}

export async function prunePolls(ctx: Ctx) {
  await ctx.db.delete(polls).where(lt(polls.created, new Date(Date.now() - KEEP_DAYS * DAY_MS)));
}

export async function listPolls(ctx: Ctx, actor: Actor, guild: string) {
  const snap = await readAccess(ctx, actor, guild);
  const visible = snap.channels.filter((c) => canUseChannel(snap, c.id, P.ReadMessageHistory)).map((c) => c.id);
  const rows = await ctx.db
    .select()
    .from(polls)
    .where(and(eq(polls.guild, guild), inArray(polls.channel, visible)))
    .orderBy(desc(polls.created))
    .limit(10);
  const found = await Promise.all(
    rows.map(async ({ message, channel }) => {
      try {
        const { poll } = (await ctx.rest.get(Routes.channelMessage(channel, message))) as APIMessage;
        return poll ? [{ messageId: message, channelId: channel, ...pollResults(poll) }] : [];
      } catch (e) {
        if (!(e instanceof DiscordAPIError) || e.status !== 404) throw e;
        await ctx.db.delete(polls).where(eq(polls.message, message));
        return [];
      }
    }),
  );
  return found.flat();
}
