import { redactSecrets } from "../util";
import { activity, cases } from "@cordpilot/db";
import { and, gt, lt, desc, eq, or, isNull } from "drizzle-orm";
import { Routes, PermissionFlagsBits as P } from "discord-api-types/v10";
import { readAccess, requireAdmin, type Actor, type Ctx } from "../access";
import { serverLang } from "../automation/config";
import { t, withLang } from "../i18n";
import { EVENTS, RULES } from "../labels";
import { labelOf } from "../plan/describe";
import { getModuleConfig } from "../modules/store";
import { has } from "../permissions";

import { defaults, settings, type Category, type Settings } from "./schema";

const stored = settings.strip();
export async function staffSettings(ctx: Ctx, guild: string) {
  const value = await getModuleConfig(ctx, guild, "staff");
  return value ? stored.parse(value) : defaults;
}
type Event = {
  guildId: string;
  category: Category;
  event: string;
  userId?: string;
  actorId?: string;
  channelId?: string;
  previousChannelId?: string;
  roles?: string[];
  detail?: string;
  body?: string;
  /** What the Discord post shows instead of the detail, such as mentions instead of IDs. */
  shown?: () => string;
};
export function prepare(config: Settings, e: Event) {
  const target = config.logs.find((x) => x.category === e.category);
  if (
    !target ||
    [e.userId, e.actorId].some((id) => id && config.excludeUsers.includes(id)) ||
    e.roles?.some((id) => config.excludeRoles.includes(id)) ||
    [e.channelId, e.previousChannelId].some(
      (id) => id && (config.excludeChannels.includes(id) || config.logs.some((r) => r.channel === id)),
    )
  )
    return;
  if (e.category === "message" && config.excludeUsers.length && !e.userId) return;
  if (config.excludeRoles.length && !e.roles && (e.userId || e.category === "message")) return;
  const withBody = (text?: string) =>
    redactSecrets([text, e.category === "message" && config.content && e.body].filter(Boolean).join("\n")).slice(
      0,
      9000,
    );
  return { target, detail: withBody(e.detail), text: () => withBody(e.shown ? e.shown() : e.detail) };
}
const eventName = (event: string) =>
  event
    .split(",")
    .map((name) => labelOf({ ...RULES, ...EVENTS }, name))
    .join(" / ");

export async function logActivity(ctx: Ctx, event: Event) {
  const { guildId, category, userId, actorId, channelId } = event;
  const config = await staffSettings(ctx, guildId);
  if (
    category === "moderation" &&
    userId &&
    !event.roles &&
    config.excludeRoles.length &&
    config.logs.some((row) => row.category === category)
  ) {
    const member = (await ctx.rest.get(Routes.guildMember(guildId, userId)).catch(() => null)) as {
      roles: string[];
    } | null;
    if (!member) return;
    event = { ...event, roles: member.roles };
  }
  const log = prepare(config, event);
  if (!log) return;
  const { target, detail, text } = log;
  await ctx.db.insert(activity).values({
    guildId,
    category,
    userId,
    actorId,
    channelId,
    event: event.event,
    detail,
    expiresAt: new Date(Date.now() + target.days * 86400000),
  });
  if (!target.channel) return;
  const dest = (await ctx.rest.get(Routes.channel(target.channel))) as {
    guild_id?: string;
    permission_overwrites?: { id: string; deny: string }[];
  };
  const everyone = dest.permission_overwrites?.find((r) => r.id === guildId);
  if (dest.guild_id !== guildId || !everyone || !has(BigInt(everyone.deny), P.ViewChannel)) return;
  const embed = withLang(await serverLang(ctx, guildId), () => ({
    title: target.title,
    color: parseInt(target.color.slice(1), 16),
    description: [`**${eventName(event.event)}**`, text()].filter(Boolean).join("\n").slice(0, 4096),
    fields: [
      userId && { name: t("Member"), value: `<@${userId}>`, inline: true },
      actorId && { name: t("Done by"), value: `<@${actorId}>`, inline: true },
      channelId && { name: t("Channel"), value: `<#${channelId}>`, inline: true },
    ].filter(Boolean),
    timestamp: new Date().toISOString(),
  }));
  await ctx.rest.post(Routes.channelMessages(target.channel), {
    body: { allowed_mentions: { parse: [] }, embeds: [embed] },
  });
}
export async function pruneActivity(ctx: Ctx) {
  await ctx.db.delete(activity).where(lt(activity.expiresAt, new Date()));
}
export async function activityPage(ctx: Ctx, actor: Actor, guildId: string, category?: Category) {
  requireAdmin(await readAccess(ctx, actor, guildId));
  const rows = await ctx.db
    .select()
    .from(activity)
    .where(
      and(
        eq(activity.guildId, guildId),
        gt(activity.expiresAt, new Date()),
        category ? eq(activity.category, category) : undefined,
      ),
    )
    .orderBy(desc(activity.createdAt))
    .limit(100);
  const reviews = await ctx.db
    .select({ id: cases.id, user: cases.userId, at: cases.createdAt })
    .from(cases)
    .where(
      and(
        eq(cases.guildId, guildId),
        eq(cases.outcome, "review"),
        isNull(cases.revokedAt),
        or(isNull(cases.expiresAt), gt(cases.expiresAt, new Date())),
      ),
    )
    .orderBy(desc(cases.createdAt))
    .limit(50);
  return { config: await staffSettings(ctx, guildId), rows, reviews };
}
