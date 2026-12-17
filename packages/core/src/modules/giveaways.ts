import { randomInt } from "node:crypto";
import { giveawayEntries, giveaways, guilds } from "@cordpilot/db";
import { DiscordAPIError } from "@discordjs/rest";
import { RESTJSONErrorCodes, Routes, type APIGuildMember, type APIMessage } from "discord-api-types/v10";
import { and, count, desc, eq, inArray, isNull, lt, lte, or } from "drizzle-orm";
import { AccessDenied, readAccess, type Actor, type Ctx } from "../access";
import { readAutomation } from "../automation/config";
import { canUseChannel } from "../effective";
import { safeFailure } from "../failure";
import { t, translate, type Key, type Lang } from "../i18n";
import type { Step } from "../plan/types";
import { DAY_MS } from "../util";

const KEEP_DAYS = 30;
const ANNOUNCE_AGAIN_MS = 2 * 60_000;

export type Giveaway = typeof giveaways.$inferSelect;
type Winner = Giveaway["picked"][number];
type Created = Extract<Step, { op: "create_giveaway" }>;

const mention = (users: Winner[]) => users.map((u) => `<@${u.id}>`).join(" ");

// Discord answered and asking again would not help, for example because the channel is gone.
const refused = (e: unknown) => e instanceof DiscordAPIError && e.status < 500 && e.status !== 429;
const unlessRefused = (e: unknown) => {
  if (!refused(e)) throw e;
};

export function giveawayMessage(g: Giveaway, entries: number) {
  const say = (key: Key, vars?: Record<string, unknown>) => translate(g.lang as Lang, key, vars);
  const open = g.status === "open";
  const time = Math.floor(+(open ? g.ends : (g.ended ?? g.ends)) / 1000);
  const lines = [
    open ? say("Ends <t:{time}:R> (<t:{time}:f>)", { time }) : say("Ended <t:{time}:f>", { time }),
    say("Number of winners: {count}", { count: g.winners }),
    ...(g.role ? [say("Only for members with {role}", { role: `<@&${g.role}>` })] : []),
    ...(g.memberDays ? [say("Only for members who joined at least {days} days ago", { days: g.memberDays })] : []),
    ...(open ? [] : [say("Winners: {users}", { users: mention(g.picked) || say("nobody") })]),
  ];
  return {
    embeds: [
      {
        title: g.prize,
        description: [...(g.description ? [g.description, ""] : []), ...lines].join("\n"),
        color: parseInt(g.color.slice(1), 16),
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: open ? 1 : 2,
            label: `${open ? say("Enter") : say("Ended")} (${entries})`,
            custom_id: `giveaway:${g.id}`,
            disabled: !open,
          },
        ],
      },
    ],
    allowed_mentions: { parse: [] },
  };
}

const find = (ctx: Ctx, guild: string, id: string) =>
  ctx.db.query.giveaways.findFirst({ where: and(eq(giveaways.id, id), eq(giveaways.guild, guild)) });

async function countEntries(ctx: Ctx, id: string) {
  const [row] = await ctx.db.select({ n: count() }).from(giveawayEntries).where(eq(giveawayEntries.giveaway, id));
  return row?.n ?? 0;
}

export async function refreshGiveaway(ctx: Ctx, guild: string, id: string) {
  const g = await find(ctx, guild, id);
  if (g?.message)
    await ctx.rest.patch(Routes.channelMessage(g.channel, g.message), {
      body: giveawayMessage(g, await countEntries(ctx, id)),
    });
}

export async function openGiveaway(ctx: Ctx, guild: string, step: Created) {
  const { profile } = await readAutomation(ctx, guild);
  await ctx.db.insert(guilds).values({ id: guild, name: guild }).onConflictDoNothing();
  const [g] = await ctx.db
    .insert(giveaways)
    .values({
      guild,
      channel: step.channelId,
      prize: step.prize,
      description: step.description,
      winners: step.winners,
      role: step.role?.id,
      memberDays: step.memberDays,
      ends: new Date(step.ends),
      lang: profile.language,
      color: profile.color,
    })
    .returning();
  try {
    const message = (await ctx.rest.post(Routes.channelMessages(g!.channel), {
      body: giveawayMessage(g!, 0),
    })) as APIMessage;
    await ctx.db.update(giveaways).set({ message: message.id }).where(eq(giveaways.id, g!.id));
    return {
      id: g!.id,
      output: t("Posted: {url}", { url: `https://discord.com/channels/${guild}/${g!.channel}/${message.id}` }),
    };
  } catch (e) {
    await ctx.db.delete(giveaways).where(eq(giveaways.id, g!.id));
    throw e;
  }
}

interface Entrant {
  id: string;
  roles: string[];
  joinedAt: number | null;
}

/** Why someone cannot take part, or undefined if they can. */
export function ineligible(g: Pick<Giveaway, "role" | "memberDays">, who: Omit<Entrant, "id">, now = Date.now()) {
  if (g.role && !who.roles.includes(g.role)) return "role" as const;
  if (g.memberDays && (!who.joinedAt || now - who.joinedAt < g.memberDays * DAY_MS)) return "days" as const;
  return undefined;
}

/** Enters a giveaway, or leaves it when already entered. */
export async function toggleEntry(ctx: Ctx, guild: string, message: string, id: string, who: Entrant) {
  const g = await find(ctx, guild, id);
  if (!g || g.message !== message || g.status !== "open" || +g.ends <= Date.now()) return { state: "closed" as const };
  const entry = { giveaway: id, user: who.id };
  const left = await ctx.db
    .delete(giveawayEntries)
    .where(and(eq(giveawayEntries.giveaway, id), eq(giveawayEntries.user, who.id)))
    .returning();
  if (left.length) return { state: "left" as const };
  const reason = ineligible(g, who);
  if (reason) return { state: reason, role: g.role, days: g.memberDays };
  await ctx.db.insert(giveawayEntries).values(entry).onConflictDoNothing();
  return { state: "entered" as const };
}

async function pick(ctx: Ctx, g: Giveaway, wanted: number) {
  const rows = await ctx.db
    .select({ user: giveawayEntries.user })
    .from(giveawayEntries)
    .where(eq(giveawayEntries.giveaway, g.id));
  const pool = rows.map((r) => r.user).filter((user) => !g.picked.some((w) => w.id === user));
  const winners: Winner[] = [];
  while (pool.length && winners.length < wanted) {
    const [user] = pool.splice(randomInt(pool.length), 1);
    const member = (await ctx.rest.get(Routes.guildMember(g.guild, user!)).catch((e) => {
      if (e instanceof DiscordAPIError && e.code === RESTJSONErrorCodes.UnknownMember) return null;
      throw e;
    })) as APIGuildMember | null;
    if (!member || ineligible(g, { roles: member.roles, joinedAt: Date.parse(member.joined_at ?? "") || null }))
      continue;
    winners.push({ id: user!, name: member.nick ?? member.user.global_name ?? member.user.username });
  }
  return winners;
}

async function announce(ctx: Ctx, g: Giveaway, winners: Winner[], key: Key) {
  await refreshGiveaway(ctx, g.guild, g.id).catch(unlessRefused);
  const lang = g.lang as Lang;
  await ctx.rest
    .post(Routes.channelMessages(g.channel), {
      body: {
        content: winners.length
          ? translate(lang, key, { users: mention(winners), prize: g.prize })
          : translate(lang, "The giveaway for **{prize}** ended, but nobody who entered can win.", { prize: g.prize }),
        message_reference: g.message ? { message_id: g.message, fail_if_not_exists: false } : undefined,
        allowed_mentions: { users: winners.map((w) => w.id) },
        // Discord drops a second message with the same nonce, in case the first answer got lost.
        nonce: (winners[0]?.id ?? "") + g.id.slice(0, 4),
        enforce_nonce: true,
      },
    })
    .catch(unlessRefused);
}

const announceWinners = async (ctx: Ctx, g: Giveaway) => {
  await announce(ctx, g, g.picked, "Congratulations {users}! You won **{prize}**.");
  await ctx.db.update(giveaways).set({ status: "ended" }).where(eq(giveaways.id, g.id));
};

async function draw(ctx: Ctx, g: Giveaway) {
  const picked = await pick(ctx, g, g.winners);
  const [drawn] = await ctx.db
    .update(giveaways)
    .set({ status: "drawn", picked, ended: new Date() })
    .where(and(eq(giveaways.id, g.id), eq(giveaways.status, "open")))
    .returning();
  if (drawn) await announceWinners(ctx, drawn);
}

export async function endGiveaway(ctx: Ctx, guild: string, id: string) {
  const g = await find(ctx, guild, id);
  if (g?.status !== "open") throw new AccessDenied(t("This giveaway already ended"));
  await draw(ctx, g);
}

export async function rerollGiveaway(ctx: Ctx, guild: string, id: string, user: string) {
  const g = await find(ctx, guild, id);
  if (!g?.picked.some((w) => w.id === user)) throw new AccessDenied(t("This member did not win the giveaway"));
  const [next] = await pick(ctx, g, 1);
  if (!next) return { output: t("Nobody else who entered can win, so the winners stay the same") };
  const picked = g.picked.map((w) => (w.id === user ? next : w));
  await ctx.db.transaction(async (db) => {
    await db.update(giveaways).set({ picked }).where(eq(giveaways.id, id));
    // Without an entry they can't be drawn again in another reroll.
    await db.delete(giveawayEntries).where(and(eq(giveawayEntries.giveaway, id), eq(giveawayEntries.user, user)));
  });
  await announce(ctx, { ...g, picked }, [next], "Redrawn: congratulations {users}! You won **{prize}**.");
  return undefined;
}

export async function deleteGiveaway(ctx: Ctx, guild: string, id: string) {
  const g = await find(ctx, guild, id);
  if (!g) return;
  if (g.message) await ctx.rest.delete(Routes.channelMessage(g.channel, g.message)).catch(unlessRefused);
  await ctx.db.delete(giveaways).where(eq(giveaways.id, id));
}

/** Draws the giveaways that are over and finishes announcements that were interrupted. */
export async function settleGiveaways(ctx: Ctx, now = Date.now()) {
  const due = await ctx.db
    .select({ giveaway: giveaways })
    .from(giveaways)
    .innerJoin(guilds, eq(guilds.id, giveaways.guild))
    .where(
      and(
        isNull(guilds.leftAt),
        or(
          and(eq(giveaways.status, "open"), lte(giveaways.ends, new Date(now))),
          and(eq(giveaways.status, "drawn"), lt(giveaways.ended, new Date(now - ANNOUNCE_AGAIN_MS))),
        ),
      ),
    )
    .orderBy(giveaways.ends)
    .limit(50);
  for (const { giveaway } of due)
    await (giveaway.status === "open" ? draw(ctx, giveaway) : announceWinners(ctx, giveaway)).catch((e) =>
      console.error("giveaway failed", giveaway.id, safeFailure(e)),
    );
}

export async function pruneGiveaways(ctx: Ctx) {
  await ctx.db
    .delete(giveaways)
    .where(and(eq(giveaways.status, "ended"), lt(giveaways.ended, new Date(Date.now() - KEEP_DAYS * DAY_MS))));
}

export async function listGiveaways(ctx: Ctx, actor: Actor, guild: string) {
  const snap = await readAccess(ctx, actor, guild);
  const visible = snap.channels.filter((c) => canUseChannel(snap, c.id)).map((c) => c.id);
  const rows = await ctx.db
    .select({ giveaway: giveaways, entries: count(giveawayEntries.user) })
    .from(giveaways)
    .leftJoin(giveawayEntries, eq(giveawayEntries.giveaway, giveaways.id))
    .where(and(eq(giveaways.guild, guild), inArray(giveaways.channel, visible)))
    .groupBy(giveaways.id)
    .orderBy(desc(giveaways.created))
    .limit(50);
  return rows.map(({ giveaway: g, entries }) => ({
    id: g.id,
    channelId: g.channel,
    messageId: g.message,
    prize: g.prize,
    winners: g.winners,
    role: g.role,
    memberDays: g.memberDays,
    status: g.status === "open" ? ("open" as const) : ("ended" as const),
    ends: g.ends.toISOString(),
    entries,
    picked: g.picked,
  }));
}
