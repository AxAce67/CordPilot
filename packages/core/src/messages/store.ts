import { t } from "../i18n";
import { deliveries, posts, operations } from "@cordpilot/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { AccessDenied, loadAccess, type Ctx, type Actor } from "../access";
import { MessageSchema } from "./schema";

const owner = (actor: Actor, guild: string) =>
  and(eq(deliveries.guildId, guild), eq(deliveries.userId, actor.userId ?? "local"));

async function post(ctx: Ctx, guild: string, id: string, actor?: Actor) {
  const [row] = await ctx.db
    .select({ input: operations.input, deliveryId: posts.deliveryId, channel: posts.channelId })
    .from(posts)
    .innerJoin(deliveries, eq(deliveries.id, posts.deliveryId))
    .innerJoin(operations, eq(operations.id, deliveries.id))
    .where(and(eq(posts.id, id), actor ? owner(actor, guild) : eq(deliveries.guildId, guild)));
  if (!row) throw new AccessDenied(t("The post was not found"));
  return row;
}

export async function ownedPost(ctx: Ctx, actor: Actor, guild: string, id: string) {
  const row = await post(ctx, guild, id, actor);
  return MessageSchema.parse(row.input);
}

export async function postControl(ctx: Ctx, guild: string, channel: string, id: string, customId: string) {
  const row = await post(ctx, guild, id);
  const match = /^post:([^:]+):([0-4])$/.exec(customId);
  if (row.channel !== channel || match?.[1] !== row.deliveryId) throw new AccessDenied();
  return MessageSchema.parse(row.input).controls?.[Number(match[2])];
}

export async function publicationHistory(ctx: Ctx, actor: Actor, guild: string) {
  await loadAccess(ctx, actor, guild);
  const info = {
    id: deliveries.id,
    channel: sql<string>`${operations.input}->>'channel'`,
    title: sql<string>`left(coalesce(nullif(${operations.input}->>'content',''), ${operations.input}#>>'{embeds,0,title}',${operations.input}#>>'{sections,0}',${operations.input}#>>'{controls,0,label}',${operations.input}#>>'{files,0,name}','Embed'),120)`,
    repeat: sql<string | null>`${operations.input}->>'repeat'`,
    custom: sql<boolean>`${operations.input} ? 'sender'`,
  };
  const jobs = await ctx.db
    .select({ ...info, state: deliveries.state, at: deliveries.nextAt })
    .from(deliveries)
    .innerJoin(operations, eq(operations.id, deliveries.id))
    .where(and(owner(actor, guild), sql`${deliveries.state} not in ('sent','cancelled')`))
    .orderBy(deliveries.nextAt);
  const sent = await ctx.db
    .select({ ...info, messageId: posts.id, at: posts.createdAt })
    .from(posts)
    .innerJoin(deliveries, eq(deliveries.id, posts.deliveryId))
    .innerJoin(operations, eq(operations.id, deliveries.id))
    .where(owner(actor, guild))
    .orderBy(desc(posts.createdAt))
    .limit(100);
  return { jobs, sent };
}

export async function stopPublication(ctx: Ctx, actor: Actor, guild: string, id: string) {
  await loadAccess(ctx, actor, guild);
  const [row] = await ctx.db
    .update(deliveries)
    .set({ state: "cancelled", updatedAt: new Date() })
    .where(and(owner(actor, guild), eq(deliveries.id, id), eq(deliveries.state, "queued")))
    .returning();
  if (!row) throw new AccessDenied(t("There is no scheduled post to stop"));
  return { status: "cancelled" };
}
