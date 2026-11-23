import { DiscordAPIError, REST } from "@discordjs/rest";
import { operations, type Db } from "@cordpilot/db";
import {
  PermissionFlagsBits,
  RESTJSONErrorCodes,
  Routes,
  type APIBan,
  type APIExtendedInvite,
  type APIGuildScheduledEvent,
  type APIInvite,
  type APIMessage,
  type APITemplate,
  type APIThreadChannel,
  type APIWebhook,
  type APIGuildMember,
  type APIUser,
  type RESTGetAPICurrentUserGuildsResult,
} from "discord-api-types/v10";
import { desc, eq } from "drizzle-orm";
import { applyPlan, type ApplyResult } from "./apply";
import { exportSpec, formatPlan } from "./format";
import { has } from "./permissions";
import { normalizeChannelName } from "./plan/channels";
import { buildActionPlan, buildMemberPlan, buildPlan, ServerActionsSchema, type MessageInfo, type ServerAction, type ServerResources, hasErrors, MemberActionsSchema, type Plan, type TargetMember } from "./plan";
import { fetchSnapshot, type Snapshot } from "./snapshot";
import { ServerSpecSchema } from "./spec";
import { stableStringify } from "./util";

export interface Ctx {
  db: Db;
  rest: REST;
}

export interface UserGuild {
  id: string;
  name: string;
  owner: boolean;
  permissions: string;
}

export interface Actor {
  userId: string | null;
  source: "mcp" | "dashboard" | "slash";
  userGuilds?: () => Promise<UserGuild[]>;
}

export const LOCAL_ACTOR: Actor = { userId: null, source: "mcp" };

export class AccessDenied extends Error {}

export function createRest(token = process.env.DISCORD_TOKEN): REST {
  if (!token) throw new Error("DISCORD_TOKEN が設定されていません");
  return new REST({ version: "10" }).setToken(token);
}

const canManageGuild = (perms: bigint) =>
  has(perms, PermissionFlagsBits.ManageGuild) || has(perms, PermissionFlagsBits.Administrator);

async function listBotGuilds(rest: REST) {
  const out: { id: string; name: string }[] = [];
  for (let after: string | undefined; ; ) {
    const query = new URLSearchParams({ limit: "200", ...(after ? { after } : {}) });
    const page = (await rest.get(Routes.userGuilds(), { query })) as RESTGetAPICurrentUserGuildsResult;
    out.push(...page.map((g) => ({ id: g.id, name: g.name })));
    if (page.length < 200) return out;
    after = page.at(-1)!.id;
  }
}

export async function listGuilds(ctx: Ctx, actor: Actor) {
  const botGuilds = await listBotGuilds(ctx.rest);
  if (!actor.userGuilds) return botGuilds;
  const manageable = new Set(
    (await actor.userGuilds()).filter((g) => g.owner || canManageGuild(BigInt(g.permissions))).map((g) => g.id),
  );
  return botGuilds.filter((g) => manageable.has(g.id));
}

async function loadSnapshot(ctx: Ctx, actor: Actor, guildId: string): Promise<Snapshot> {
  let snap: Snapshot;
  try {
    snap = await fetchSnapshot(ctx.rest, guildId, actor.userId ?? undefined);
  } catch (e) {
    const notJoined: number[] = [RESTJSONErrorCodes.UnknownGuild, RESTJSONErrorCodes.MissingAccess];
    if (e instanceof DiscordAPIError && notJoined.includes(Number(e.code)))
      throw new AccessDenied("Botがこのサーバーに参加していません");
    throw e;
  }
  if (snap.actor === null) throw new AccessDenied("このサーバーのメンバーではありません");
  if (snap.actor && !canManageGuild(BigInt(snap.actor.permissions)))
    throw new AccessDenied("このサーバーの「サーバー管理」権限がありません");
  return snap;
}

export async function getServerStructure(ctx: Ctx, actor: Actor, guildId: string) {
  return exportSpec(await loadSnapshot(ctx, actor, guildId));
}

interface Planner {
  build(ctx: Ctx, actor: Actor, guildId: string, input: unknown): Promise<{ plan: Plan; snap: Snapshot; input: unknown }>;
}

const PLANNERS: Record<string, Planner> = {
  server_spec: {
    async build(ctx, actor, guildId, raw) {
      const spec = ServerSpecSchema.parse(raw);
      const snap = await loadSnapshot(ctx, actor, guildId);
      return { plan: buildPlan(snap, spec), snap, input: spec };
    },
  },
  server_actions: {
    async build(ctx, actor, guildId, raw) {
      const actions = ServerActionsSchema.parse(raw);
      const snap = await loadSnapshot(ctx, actor, guildId);
      return { plan: buildActionPlan(snap, await fetchResources(ctx.rest, snap, actions), actions), snap, input: actions };
    },
  },
  member_actions: {
    async build(ctx, actor, guildId, raw) {
      const actions = MemberActionsSchema.parse(raw);
      const snap = await loadSnapshot(ctx, actor, guildId);
      const targets = new Map<string, TargetMember>();
      for (const userId of new Set(actions.map((a) => a.user))) targets.set(userId, await fetchTarget(ctx.rest, guildId, userId));
      return { plan: buildMemberPlan(snap, targets, actions), snap, input: actions };
    },
  },
};

function findChannelId(snap: Snapshot, threads: { id: string }[], ref: string): string | undefined {
  if (threads.some((t) => t.id === ref) || snap.channels.some((c) => c.id === ref)) return ref;
  return snap.channels.find((c) => c.name === ref || c.name === normalizeChannelName(ref, c.type))?.id;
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
  };
}

async function fetchResources(rest: REST, snap: Snapshot, actions: ServerAction[]): Promise<ServerResources> {
  const guildId = snap.guild.id;
  const [invites, webhooks, events, templates, active] = (await Promise.all([
    rest.get(Routes.guildInvites(guildId)),
    rest.get(Routes.guildWebhooks(guildId)),
    rest.get(Routes.guildScheduledEvents(guildId)),
    rest.get(Routes.guildTemplates(guildId)).catch(() => []),
    rest.get(Routes.guildActiveThreads(guildId)),
  ])) as [APIInvite[], APIWebhook[], APIGuildScheduledEvent[], APITemplate[], { threads: APIThreadChannel[] }];
  const threads = active.threads.map((t) => ({ id: t.id, name: t.name, parentId: t.parent_id ?? null }));

  const messages = new Map<string, MessageInfo>();
  const wanted = new Map<string, Set<string>>();
  for (const a of actions) {
    const ids = "messageIds" in a ? a.messageIds : "messageId" in a ? [a.messageId] : [];
    const channelId = ids.length && "channel" in a && a.channel ? findChannelId(snap, threads, a.channel) : undefined;
    if (channelId) ids.forEach((id) => (wanted.get(channelId) ?? wanted.set(channelId, new Set()).get(channelId)!).add(id));
  }
  for (const [channelId, ids] of wanted) {
    const recent = (await rest.get(Routes.channelMessages(channelId), { query: new URLSearchParams({ limit: "100" }) })) as APIMessage[];
    for (const m of recent) if (ids.has(m.id)) messages.set(m.id, toMessageInfo(m));
    for (const id of ids) {
      if (messages.has(id)) continue;
      const m = (await rest.get(Routes.channelMessage(channelId, id)).catch(() => null)) as APIMessage | null;
      if (m) messages.set(id, toMessageInfo(m));
    }
  }

  return {
    invites: invites.map((i) => ({ code: i.code, channel: i.channel?.name ?? "" })),
    webhooks: webhooks.map((w) => ({ id: w.id, name: w.name ?? "" })),
    events: events.map((e) => ({ id: e.id, name: e.name, status: e.status })),
    templates: templates.map((t) => ({ code: t.code, name: t.name })),
    threads,
    messages,
  };
}

const notFound = (e: unknown, code: number) => e instanceof DiscordAPIError && e.code === code;

async function fetchTarget(rest: REST, guildId: string, userId: string): Promise<TargetMember> {
  const user = (await rest.get(Routes.user(userId)).catch((e) => {
    if (notFound(e, RESTJSONErrorCodes.UnknownUser)) throw new AccessDenied(`ユーザー ${userId} が見つかりません`);
    throw e;
  })) as APIUser;
  const member = (await rest.get(Routes.guildMember(guildId, userId)).catch((e) => {
    if (notFound(e, RESTJSONErrorCodes.UnknownMember)) return null;
    throw e;
  })) as APIGuildMember | null;
  const banned = await rest.get(Routes.guildBan(guildId, userId)).then(
    () => true,
    (e) => {
      if (notFound(e, RESTJSONErrorCodes.UnknownBan)) return false;
      throw e;
    },
  );
  return {
    userId,
    username: user.username,
    member: member && { roles: member.roles, nick: member.nick ?? null, timedOutUntil: member.communication_disabled_until ?? null },
    banned,
  };
}

async function createOperation(ctx: Ctx, actor: Actor, guildId: string, kind: string, input: unknown) {
  const built = await PLANNERS[kind]!.build(ctx, actor, guildId, input);
  const { plan } = built;
  const [op] = await ctx.db
    .insert(operations)
    .values({
      guildId,
      actorUserId: actor.userId,
      source: actor.source,
      kind,
      input: built.input,
      plan,
      status: plan.steps.length === 0 || hasErrors(plan) ? "superseded" : "planned",
    })
    .returning({ id: operations.id });
  return { operationId: op!.id, plan, preview: formatPlan(plan, built.snap) };
}

export const planServerSpec = (ctx: Ctx, actor: Actor, guildId: string, spec: unknown) =>
  createOperation(ctx, actor, guildId, "server_spec", spec);

export const planMemberActions = (ctx: Ctx, actor: Actor, guildId: string, actions: unknown) =>
  createOperation(ctx, actor, guildId, "member_actions", actions);

export const planServerActions = (ctx: Ctx, actor: Actor, guildId: string, actions: unknown) =>
  createOperation(ctx, actor, guildId, "server_actions", actions);

export type ApplyOutcome =
  | { status: "applied"; result: ApplyResult; preview: string }
  | { status: "failed"; result: ApplyResult; preview: string }
  | { status: "rejected"; reason: string; preview?: string };

export async function applyOperation(ctx: Ctx, actor: Actor, operationId: string): Promise<ApplyOutcome> {
  const op = await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) });
  if (!op || op.actorUserId !== actor.userId) return { status: "rejected", reason: "操作が見つかりません" };
  if (op.status !== "planned") return { status: "rejected", reason: `この操作は適用できる状態ではありません (status: ${op.status})` };

  const { plan: fresh, snap } = await PLANNERS[op.kind]!.build(ctx, actor, op.guildId, op.input);
  const preview = formatPlan(fresh, snap);

  // jsonb reorders object keys, so compare key-order-independently.
  if (stableStringify(fresh.steps) !== stableStringify((op.plan as Plan).steps)) {
    await ctx.db.update(operations).set({ status: "superseded" }).where(eq(operations.id, op.id));
    return {
      status: "rejected",
      reason: "プレビュー後にサーバーの状態が変わったため中止しました。もう一度planしてください",
      preview,
    };
  }
  if (hasErrors(fresh)) return { status: "rejected", reason: "エラーがあるため適用できません", preview };

  const result = await applyPlan(ctx.rest, fresh, { reason: `CordPilot operation ${op.id}`, notifyUserId: actor.userId });
  await ctx.db
    .update(operations)
    .set({
      status: result.ok ? "applied" : "failed",
      result,
      error: result.results.find((r) => !r.ok)?.error ?? null,
      appliedAt: new Date(),
    })
    .where(eq(operations.id, op.id));
  return { status: result.ok ? "applied" : "failed", result, preview };
}

export async function findMembers(ctx: Ctx, actor: Actor, guildId: string, query: string, limit = 10) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  const roleName = new Map(snap.roles.map((r) => [r.id, r.name]));
  const members = (await ctx.rest.get(Routes.guildMembersSearch(guildId), {
    query: new URLSearchParams({ query, limit: String(limit) }),
  })) as APIGuildMember[];
  return members.map((m) => ({
    id: m.user.id,
    username: m.user.username,
    displayName: m.nick ?? m.user.global_name ?? m.user.username,
    bot: m.user.bot ?? false,
    roles: m.roles.map((id) => roleName.get(id) ?? id),
    ...(m.communication_disabled_until ? { timedOutUntil: m.communication_disabled_until } : {}),
  }));
}

export async function listInvites(ctx: Ctx, actor: Actor, guildId: string) {
  await loadSnapshot(ctx, actor, guildId);
  const invites = (await ctx.rest.get(Routes.guildInvites(guildId))) as APIExtendedInvite[];
  return invites.map((i) => ({
    code: i.code,
    channel: i.channel?.name,
    inviter: i.inviter?.username,
    uses: i.uses,
    maxUses: i.max_uses || null,
    expiresAt: i.expires_at ?? null,
  }));
}

export async function listWebhooks(ctx: Ctx, actor: Actor, guildId: string) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  const channelName = new Map(snap.channels.map((c) => [c.id, c.name]));
  const hooks = (await ctx.rest.get(Routes.guildWebhooks(guildId))) as APIWebhook[];
  return hooks.map((w) => ({ id: w.id, name: w.name, channel: channelName.get(w.channel_id ?? "") ?? w.channel_id, createdBy: w.user?.username }));
}

export async function listEvents(ctx: Ctx, actor: Actor, guildId: string) {
  await loadSnapshot(ctx, actor, guildId);
  const events = (await ctx.rest.get(Routes.guildScheduledEvents(guildId))) as APIGuildScheduledEvent[];
  const status = ["", "scheduled", "active", "completed", "canceled"];
  return events.map((e) => ({
    id: e.id,
    name: e.name,
    start: e.scheduled_start_time,
    end: e.scheduled_end_time,
    status: status[e.status],
    channelId: e.channel_id,
    location: e.entity_metadata?.location,
  }));
}

export async function listTemplates(ctx: Ctx, actor: Actor, guildId: string) {
  await loadSnapshot(ctx, actor, guildId);
  const templates = (await ctx.rest.get(Routes.guildTemplates(guildId))) as APITemplate[];
  return templates.map((t) => ({
    code: t.code,
    name: t.name,
    description: t.description,
    uses: t.usage_count,
    needsSync: t.is_dirty ?? false,
    url: `https://discord.new/${t.code}`,
  }));
}

export async function listThreads(ctx: Ctx, actor: Actor, guildId: string) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  const { threads } = (await ctx.rest.get(Routes.guildActiveThreads(guildId))) as { threads: APIThreadChannel[] };
  const name = new Map(snap.channels.map((c) => [c.id, c.name]));
  return threads.map((t) => ({
    id: t.id,
    name: t.name,
    parent: name.get(t.parent_id ?? "") ?? t.parent_id,
    locked: t.thread_metadata?.locked ?? false,
    messages: t.message_count,
  }));
}

export async function listMessages(ctx: Ctx, actor: Actor, guildId: string, channel: string, limit = 20) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  const { threads } = (await ctx.rest.get(Routes.guildActiveThreads(guildId))) as { threads: APIThreadChannel[] };
  const channelId = findChannelId(snap, threads, channel);
  if (!channelId) throw new AccessDenied(`チャンネル「${channel}」が見つかりません`);
  const messages = (await ctx.rest.get(Routes.channelMessages(channelId), {
    query: new URLSearchParams({ limit: String(limit) }),
  })) as APIMessage[];
  return messages.map((m) => ({
    id: m.id,
    author: m.author.username,
    bot: m.author.bot ?? false,
    at: m.timestamp,
    pinned: m.pinned,
    content: m.content || null,
  }));
}

export async function listBans(ctx: Ctx, actor: Actor, guildId: string) {
  await loadSnapshot(ctx, actor, guildId);
  const bans = (await ctx.rest.get(Routes.guildBans(guildId), { query: new URLSearchParams({ limit: "100" }) })) as APIBan[];
  return bans.map((b) => ({ id: b.user.id, username: b.user.username, reason: b.reason }));
}

export async function listOperations(ctx: Ctx, actor: Actor, guildId: string, limit = 20) {
  await loadSnapshot(ctx, actor, guildId);
  return ctx.db
    .select({
      id: operations.id,
      kind: operations.kind,
      source: operations.source,
      actorUserId: operations.actorUserId,
      status: operations.status,
      error: operations.error,
      createdAt: operations.createdAt,
      appliedAt: operations.appliedAt,
    })
    .from(operations)
    .where(eq(operations.guildId, guildId))
    .orderBy(desc(operations.createdAt))
    .limit(limit);
}
