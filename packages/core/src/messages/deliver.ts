import { t } from "../i18n";
import { inBackground } from "../background";
import { deliveries, operations, posts } from "@cordpilot/db";
import { Routes, type APIWebhook } from "discord-api-types/v10";
import { and, eq, lte } from "drizzle-orm";
import { z } from "zod";
import { AccessDenied, loadAccess, type Actor, type Ctx } from "../access";
import type { Operation } from "../operations/history";
import type { AccessSnapshot } from "../snapshot";
import { validatePost } from "./plan";
import { discordBody } from "./render";
import { MessageSchema, type Publication } from "./schema";

async function send(ctx: Ctx, v: Publication, snap: AccessSnapshot, deliveryId: string) {
  const body = discordBody(v, snap, deliveryId);
  const files = v.files?.map((f) => ({ name: f.name, data: Buffer.from(f.data, "base64") }));
  if (v.sender) {
    const path = Routes.channelWebhooks(v.channel);
    const hooks = (await ctx.rest.get(path)) as APIWebhook[];
    const hook =
      hooks.find((h) => h.name === "CordPilot" && h.user?.id === snap.bot.userId && h.token) ??
      ((await ctx.rest.post(path, { body: { name: "CordPilot" } })) as APIWebhook);
    if (!hook.token) throw new Error("Webhook unavailable");
    return (await ctx.rest.post(Routes.webhook(hook.id, hook.token), {
      auth: false,
      query: new URLSearchParams({ wait: "true", with_components: "true" }),
      body: { ...body, ...v.sender },
      files,
    })) as { id: string };
  }
  if (v.edit)
    return (await ctx.rest.patch(Routes.channelMessage(v.channel, v.edit), { body, files })) as { id: string };
  return (await ctx.rest.post(Routes.channelMessages(v.channel), { body, files })) as { id: string };
}

export function nextRun(at: Date, repeat: Publication["repeat"], now: number) {
  if (!repeat) return null;
  const interval = (repeat === "weekly" ? 7 : 1) * 86400000;
  return new Date(at.getTime() + Math.max(1, Math.floor((now - at.getTime()) / interval) + 1) * interval);
}

function transient(e: unknown) {
  const status = (e as { status?: unknown }).status;
  if (typeof status === "number") return status === 429 || status >= 500;
  return !(e instanceof AccessDenied) && !(e instanceof z.ZodError);
}

async function dispatch(ctx: Ctx, op: Operation, at: Date) {
  const { id, guildId } = op;
  const where = and(eq(deliveries.id, id), eq(deliveries.state, "sending"));
  let repeat: Publication["repeat"];
  try {
    const v = MessageSchema.parse(op.input);
    repeat = v.repeat;
    const actor: Actor = { source: op.source, userId: op.actorUserId };
    const snap = await loadAccess(ctx, actor, guildId);
    if ((await validatePost(ctx, snap, v)).length) throw new AccessDenied();
    const message = await send(ctx, v, snap, id);
    if (v.edit)
      await ctx.db
        .update(posts)
        .set({ deliveryId: id })
        .where(and(eq(posts.id, v.edit), eq(posts.channelId, v.channel)));
    else await ctx.db.insert(posts).values({ id: message.id, channelId: v.channel, deliveryId: id });
    const nextAt = nextRun(at, v.repeat, Date.now());
    await ctx.db
      .update(deliveries)
      .set({ state: nextAt ? "queued" : "sent", nextAt: nextAt ?? at, updatedAt: new Date() })
      .where(where);
    return { id: message.id, output: "https://discord.com/channels/" + guildId + "/" + v.channel + "/" + message.id };
  } catch (e) {
    const nextAt = transient(e) ? nextRun(at, repeat, Date.now()) : null;
    await ctx.db
      .update(deliveries)
      .set(nextAt ? { state: "queued", nextAt, updatedAt: new Date() } : { state: "failed", updatedAt: new Date() })
      .where(where);
    throw new Error(t("Could not deliver this. Check the permissions and the channel."));
  }
}

export async function publish(ctx: Ctx, op: Operation) {
  const v = MessageSchema.parse(op.input);
  const nextAt = v.at ? new Date(v.at) : new Date();
  await ctx.db.insert(deliveries).values({
    id: op.id,
    guildId: op.guildId,
    userId: op.actorUserId ?? "local",
    nextAt,
    state: v.at ? "queued" : "sending",
  });
  if (v.at) return { output: t("Scheduled {time}", { time: v.at }) };
  return dispatch(ctx, op, nextAt);
}

async function deliverDue(ctx: Ctx) {
  await ctx.db
    .update(deliveries)
    .set({ state: "failed" })
    .where(and(eq(deliveries.state, "sending"), lte(deliveries.updatedAt, new Date(Date.now() - 900000))));
  const due = and(eq(deliveries.state, "queued"), lte(deliveries.nextAt, new Date()));
  const jobs = await ctx.db
    .select({ id: deliveries.id })
    .from(deliveries)
    .innerJoin(operations, eq(operations.id, deliveries.id))
    .where(and(due, eq(operations.status, "applied")))
    .orderBy(deliveries.nextAt)
    .limit(10);
  for (const { id } of jobs) {
    const [job] = await ctx.db
      .update(deliveries)
      .set({ state: "sending", updatedAt: new Date() })
      .where(and(eq(deliveries.id, id), due))
      .returning();
    if (!job) continue;
    const op = await ctx.db.query.operations.findFirst({
      where: and(eq(operations.id, id), eq(operations.status, "applied")),
    });
    if (op) await dispatch(ctx, op, job.nextAt).catch(() => console.error("scheduled delivery failed", id));
    else await ctx.db.update(deliveries).set({ state: "failed" }).where(eq(deliveries.id, id));
  }
}

export function runDeliveries(ctx: Ctx, log: (message: string) => void) {
  const tick = () =>
    inBackground(
      deliverDue(ctx)
        .catch(() => log(t("The delivery queue failed")))
        .finally(() => setTimeout(tick, 15000).unref()),
    );
  tick();
}
