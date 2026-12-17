import { t } from "../i18n";
import { canUseChannel } from "../effective";
import { giveaways } from "@cordpilot/db";
import { DiscordAPIError, type REST } from "@discordjs/rest";
import { and, eq, inArray } from "drizzle-orm";
import {
  ChannelType,
  PermissionFlagsBits as P,
  RESTJSONErrorCodes,
  Routes,
  type APIGuildMember,
  type APIGuildScheduledEvent,
  type APIInvite,
  type APIMessage,
  type APITemplate,
  type APIThreadChannel,
  type APIUser,
  type APIWebhook,
} from "discord-api-types/v10";
import { AccessDenied, type Ctx } from "../access";
import { pollResults } from "../modules/polls";
import { normalizeChannelName } from "../plan/channels";
import type { MessageInfo, ServerAction, ServerResources, TargetMember } from "../plan";
import type { AccessSnapshot, Snapshot } from "../snapshot";

export async function visibleThreads(rest: REST, snap: AccessSnapshot) {
  const { threads } = (await rest.get(Routes.guildActiveThreads(snap.guild.id))) as { threads: APIThreadChannel[] };
  return threads.filter(
    (t) => t.parent_id && canUseChannel(snap, t.parent_id, t.type === ChannelType.PrivateThread ? P.ManageThreads : 0n),
  );
}

export function findChannelId(
  snap: AccessSnapshot,
  threads: { id: string; parentId: string | null }[],
  ref: string,
): string | undefined {
  const thread = threads.find((t) => t.id === ref);
  const id = thread
    ? thread.parentId
    : (snap.channels.find((c) => c.id === ref)?.id ??
      snap.channels.find((c) => c.name === ref || c.name === normalizeChannelName(ref, c.type))?.id);
  if (!id || !canUseChannel(snap, id, P.ReadMessageHistory)) return undefined;
  return thread?.id ?? id;
}

function toMessageInfo(m: APIMessage): MessageInfo {
  return {
    id: m.id,
    channelId: m.channel_id,
    authorId: m.author.id,
    author: m.author.username,
    timestamp: m.timestamp,
    content: m.content,
    pinned: m.pinned,
    ...(m.poll ? { poll: pollResults(m.poll) } : {}),
  };
}

async function fetchGiveaways(ctx: Ctx, guild: string, actions: ServerAction[]) {
  const ids = actions.flatMap((a) =>
    a.action === "end_giveaway" || a.action === "reroll_giveaway" || a.action === "delete_giveaway" ? [a.id] : [],
  );
  if (!ids.length) return [];
  return ctx.db
    .select()
    .from(giveaways)
    .where(and(eq(giveaways.guild, guild), inArray(giveaways.id, ids)));
}

export async function fetchResources(ctx: Ctx, snap: Snapshot, actions: ServerAction[]): Promise<ServerResources> {
  const { rest } = ctx;
  const guildId = snap.guild.id;
  const [invites, webhooks, events, templates, active] = (await Promise.all([
    actions.some((a) => a.action.includes("invite")) ? rest.get(Routes.guildInvites(guildId)) : [],
    actions.some((a) => a.action.includes("webhook")) ? rest.get(Routes.guildWebhooks(guildId)) : [],
    actions.some((a) => a.action.includes("event")) ? rest.get(Routes.guildScheduledEvents(guildId)) : [],
    actions.some((a) => a.action.includes("template")) ? rest.get(Routes.guildTemplates(guildId)).catch(() => []) : [],
    actions.some((a) => "thread" in a || "channel" in a) ? visibleThreads(rest, snap) : [],
  ])) as [APIInvite[], APIWebhook[], APIGuildScheduledEvent[], APITemplate[], APIThreadChannel[]];
  const threads = active.map((t) => ({ id: t.id, name: t.name, parentId: t.parent_id ?? null }));

  const messages = new Map<string, MessageInfo>();
  const wanted = new Map<string, Set<string>>();
  for (const a of actions) {
    const ids = "messageIds" in a ? a.messageIds : "messageId" in a ? [a.messageId] : [];
    const channelId = ids.length && "channel" in a && a.channel ? findChannelId(snap, threads, a.channel) : undefined;
    if (channelId)
      ids.forEach((id) => (wanted.get(channelId) ?? wanted.set(channelId, new Set()).get(channelId)!).add(id));
  }
  for (const [channelId, ids] of wanted) {
    const recent = (await rest.get(Routes.channelMessages(channelId), {
      query: new URLSearchParams({ limit: "100" }),
    })) as APIMessage[];
    for (const m of recent) if (ids.has(m.id)) messages.set(m.id, toMessageInfo(m));
    for (const id of ids) {
      if (messages.has(id)) continue;
      const m = (await rest.get(Routes.channelMessage(channelId, id)).catch(() => null)) as APIMessage | null;
      if (m) messages.set(id, toMessageInfo(m));
    }
  }

  return {
    invites: invites.map((i) => ({ code: i.code, channel: i.channel?.name ?? "" })),
    webhooks: webhooks
      .filter((w) => w.channel_id && canUseChannel(snap, w.channel_id, P.ManageWebhooks))
      .map((w) => ({ id: w.id, name: w.name ?? "" })),
    events: events.map((e) => ({ id: e.id, name: e.name, status: e.status, start: e.scheduled_start_time })),
    templates: templates.map((t) => ({ code: t.code, name: t.name })),
    threads,
    messages,
    giveaways: await fetchGiveaways(ctx, guildId, actions),
  };
}

const notFound = (e: unknown, code: number) => e instanceof DiscordAPIError && e.code === code;

export async function fetchTarget(
  rest: REST,
  guildId: string,
  userId: string,
  checkBan: boolean,
): Promise<TargetMember> {
  const member = (await rest.get(Routes.guildMember(guildId, userId)).catch((e) => {
    if (notFound(e, RESTJSONErrorCodes.UnknownMember)) return null;
    throw e;
  })) as APIGuildMember | null;
  const user =
    member?.user ??
    ((await rest.get(Routes.user(userId)).catch((e) => {
      if (notFound(e, RESTJSONErrorCodes.UnknownUser))
        throw new AccessDenied(t("The user {userId} was not found", { userId }));
      throw e;
    })) as APIUser);
  const banned =
    checkBan &&
    (await rest.get(Routes.guildBan(guildId, userId)).then(
      () => true,
      (e) => {
        if (notFound(e, RESTJSONErrorCodes.UnknownBan)) return false;
        throw e;
      },
    ));
  return {
    userId,
    username: user.username,
    member: member && {
      roles: member.roles,
      nick: member.nick ?? null,
      timedOutUntil: member.communication_disabled_until ?? null,
    },
    banned,
  };
}
