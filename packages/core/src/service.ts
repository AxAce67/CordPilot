import { DiscordAPIError, REST } from "@discordjs/rest";
import { guilds, moduleConfigs, operations, tickets, type ApprovalMode, type Db } from "@cordpilot/db";
import { z } from "zod";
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
import { and, desc, eq, lt } from "drizzle-orm";
import { applyPlan, type ApplyResult } from "./apply";
import { exportSpec, formatPlan } from "./format";
import { channelPermissions, describePermissions, guildPermissions, isAdministratorRole, whoCan, type Subject } from "./effective";
import { has, type PermissionName } from "./permissions";
import { normalizeChannelName } from "./plan/channels";
import { buildActionPlan, buildMemberPlan, buildPlan, ServerActionsSchema, type MemberSelector, type MessageInfo, type ServerAction, type ServerResources, hasErrors, MemberActionsSchema, type Plan, type TargetMember } from "./plan";
import { fetchSnapshot, type Snapshot } from "./snapshot";
import { approverOf, getApprovalMode, isLooser, markAwaiting, needsApproval, sendApprovalRequest, storeApprovalMode } from "./approval";
import { expandSelectors, fetchAllBans, fetchAllMembers, selectMembers, targetsFromLists } from "./members-bulk";
import { buildRevert } from "./revert";
import { ticketStats } from "./modules/ticket-stats";
import { buildTicketsPlan, formatDuration, TICKET_MODULE, toTicketsInput, type TicketsConfig } from "./modules/tickets";
import { serverStructure, type StructureOptions } from "./structure";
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

export async function getServerStructure(ctx: Ctx, actor: Actor, guildId: string, opts: StructureOptions = {}) {
  return serverStructure(await loadSnapshot(ctx, actor, guildId), opts);
}

interface Planner {
  build(ctx: Ctx, actor: Actor, guildId: string, input: unknown): Promise<{ plan: Plan; snap: Snapshot; input: unknown; before: unknown }>;
}

const PLANNERS: Record<string, Planner> = {
  server_spec: {
    async build(ctx, actor, guildId, raw) {
      const spec = ServerSpecSchema.parse(raw);
      const snap = await loadSnapshot(ctx, actor, guildId);
      return { plan: buildPlan(snap, spec), snap, input: spec, before: exportSpec(snap) };
    },
  },
  server_actions: {
    async build(ctx, actor, guildId, raw) {
      const actions = ServerActionsSchema.parse(raw);
      const snap = await loadSnapshot(ctx, actor, guildId);
      const { icon, banner, splash } = snap.guild.raw;
      return {
        plan: buildActionPlan(snap, await fetchResources(ctx.rest, snap, actions), actions),
        snap,
        input: actions,
        before: { icon, banner, splash },
      };
    },
  },
  approval_mode: {
    async build(ctx, actor, guildId, raw) {
      const { mode } = z.object({ mode: z.enum(["always", "auto", "off"]) }).parse(raw);
      const snap = await loadSnapshot(ctx, actor, guildId);
      const from = await getApprovalMode(ctx, actor, guildId);
      const plan: Plan = { guildId, steps: mode === from ? [] : [{ op: "set_approval_mode", mode, from }], issues: [] };
      return { plan, snap, input: { mode }, before: { mode: from } };
    },
  },
  module_config: {
    async build(ctx, actor, guildId, raw) {
      const { module, config } = z.object({ module: z.literal(TICKET_MODULE), config: z.unknown() }).parse(raw);
      const snap = await loadSnapshot(ctx, actor, guildId);
      const current = (await getModuleConfig(ctx, guildId, module)) as TicketsConfig | null;
      return { plan: buildTicketsPlan(snap, config ?? null, current), snap, input: { module, config: config ?? null }, before: { module, config: current } };
    },
  },
  member_actions: {
    async build(ctx, actor, guildId, raw) {
      const parsed = MemberActionsSchema.parse(raw);
      const snap = await loadSnapshot(ctx, actor, guildId);
      let members: APIGuildMember[] | undefined;
      let actions = parsed;
      let notes: string[] = [];
      if (parsed.some((a) => "select" in a && a.select)) {
        members = await fetchAllMembers(ctx.rest, guildId);
        ({ actions, notes } = expandSelectors(snap, members, parsed));
      }
      const userIds = [...new Set(actions.flatMap((a) => ("user" in a && a.user ? [a.user] : [])))];
      const targets = new Map<string, TargetMember>();
      if (userIds.length > BULK_THRESHOLD) {
        const [all, bans] = await Promise.all([members ?? fetchAllMembers(ctx.rest, guildId), fetchAllBans(ctx.rest, guildId)]);
        for (const [id, t] of targetsFromLists(userIds, all, bans)) targets.set(id, t);
      } else for (const id of userIds) targets.set(id, await fetchTarget(ctx.rest, guildId, id));
      const pruneCounts = new Map<number, number>();
      for (const a of actions)
        if (a.action === "prune") {
          const roleIds = a.includeRoles.flatMap((ref) => snap.roles.find((r) => r.id === ref || r.name === ref)?.id ?? []);
          const query = new URLSearchParams({ days: String(a.days), ...(roleIds.length ? { include_roles: roleIds.join(",") } : {}) });
          const res = (await ctx.rest.get(Routes.guildPrune(guildId), { query })) as { pruned: number };
          pruneCounts.set(a.days, res.pruned);
        }
      const plan = buildMemberPlan(snap, targets, actions, pruneCounts);
      plan.issues.push(...notes.map((message) => ({ level: "warning" as const, message })));
      return { plan, snap, input: actions, before: Object.fromEntries(targets) };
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

const BULK_THRESHOLD = 10;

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

async function createOperation(ctx: Ctx, actor: Actor, guildId: string, kind: string, input: unknown, revertOf?: string) {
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
      preview: formatPlan(plan, built.snap),
      revertOf: revertOf ?? null,
      status: plan.steps.length === 0 || hasErrors(plan) ? "superseded" : "planned",
    })
    .returning({ id: operations.id });
  return { operationId: op!.id, plan, preview: formatPlan(plan, built.snap, { compact: true }) };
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

const HEARTBEAT_MS = 30_000;
const STALE_MS = 3 * 60_000;

async function failStaleApplies(ctx: Ctx, guildId: string) {
  await ctx.db
    .update(operations)
    .set({ status: "failed", error: "適用中に処理が停止しました。get_server_structure で現状を確認してください" })
    .where(and(eq(operations.guildId, guildId), eq(operations.status, "applying"), lt(operations.updatedAt, new Date(Date.now() - STALE_MS))));
}

export type StartOutcome =
  | { status: "started"; total: number; preview: string }
  | { status: "awaiting_approval"; expiresAt: string; preview: string }
  | { status: "rejected"; reason: string; preview?: string };

/** Validates the plan against the live server, then applies it in the background; progress is persisted per step. */
export async function startApply(ctx: Ctx, actor: Actor, operationId: string, opts: { approved?: boolean } = {}): Promise<StartOutcome> {
  const op = await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) });
  if (!op || op.actorUserId !== actor.userId) return { status: "rejected", reason: "操作が見つかりません" };
  if (op.status === "awaiting_approval") return { status: "rejected", reason: "DMで承認待ちです。Discordで承認してください" };
  if (op.status !== "planned") return { status: "rejected", reason: `この操作は適用できる状態ではありません (status: ${op.status})` };
  await failStaleApplies(ctx, op.guildId);
  const busy = await ctx.db.query.operations.findFirst({
    where: and(eq(operations.guildId, op.guildId), eq(operations.status, "applying")),
  });
  if (busy) return { status: "rejected", reason: `このサーバーでは別の操作 (${busy.id}) を適用中です。終わってから再実行してください` };

  const built = await PLANNERS[op.kind]!.build(ctx, actor, op.guildId, op.input);
  const fresh = built.plan;
  const preview = formatPlan(fresh, built.snap, { compact: true });
  // jsonb reorders object keys, so compare key-order-independently.
  if (stableStringify(fresh.steps) !== stableStringify((op.plan as Plan).steps)) {
    await ctx.db.update(operations).set({ status: "superseded" }).where(eq(operations.id, op.id));
    return { status: "rejected", reason: "プレビュー後にサーバーの状態が変わったため中止しました。もう一度planしてください", preview };
  }
  if (hasErrors(fresh)) return { status: "rejected", reason: "エラーがあるため適用できません", preview };

  if (!opts.approved && needsApproval(fresh, await getApprovalMode(ctx, actor, op.guildId), built.snap)) {
    const approverId = approverOf(actor);
    if (!approverId)
      return { status: "rejected", reason: "承認者が設定されていません。ローカル版では .env の APPROVER_USER_ID に自分のDiscordユーザーIDを設定してください", preview };
    const approval = await sendApprovalRequest(ctx, { operationId: op.id, approverId, guildName: built.snap.guild.name, preview }).catch(() => null);
    if (!approval)
      return { status: "rejected", reason: "承認用のDMを送れませんでした。Botと共通のサーバーのメンバーからDMを受け取れる設定か確認してください", preview };
    await markAwaiting(ctx, op.id, approval);
    return { status: "awaiting_approval", expiresAt: approval.expiresAt, preview };
  }

  const claimed = await ctx.db
    .update(operations)
    .set({ status: "applying", before: built.before, result: { ok: true, results: [] }, updatedAt: new Date() })
    .where(and(eq(operations.id, op.id), eq(operations.status, "planned")))
    .returning({ id: operations.id });
  if (!claimed.length) return { status: "rejected", reason: "この操作はすでに適用が始まっています" };

  const touch = (set: Partial<typeof operations.$inferInsert> = {}) =>
    ctx.db.update(operations).set({ ...set, updatedAt: new Date() }).where(eq(operations.id, op.id));
  const heartbeat = setInterval(() => void touch().catch(() => {}), HEARTBEAT_MS);
  void applyPlan(ctx.rest, fresh, {
    reason: `CordPilot operation ${op.id}`,
    notifyUserId: actor.userId,
    writeModuleConfig: (module, config) => saveModuleConfig(ctx, op.guildId, module, config),
    onProgress: (results) => touch({ result: { ok: true, results } }).then(() => {}),
  })
    .then(async (result) => {
      const step = fresh.steps[0];
      if (result.ok && step?.op === "set_approval_mode") await storeApprovalMode(ctx, actor, op.guildId, step.mode);
      return touch({
        status: result.ok ? "applied" : "failed",
        result,
        error: result.results.find((r) => !r.ok)?.error ?? null,
        appliedAt: new Date(),
      });
    })
    .catch((e: unknown) => touch({ status: "failed", error: e instanceof Error ? e.message : String(e) }))
    .finally(() => clearInterval(heartbeat));
  return { status: "started", total: fresh.steps.length, preview };
}

const PREVIEW_PAGE_LINES = 200;

export async function getOperation(ctx: Ctx, actor: Actor, operationId: string, page = 1) {
  const op = await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) });
  if (!op || op.actorUserId !== actor.userId) throw new AccessDenied("操作が見つかりません");
  await failStaleApplies(ctx, op.guildId);
  const fresh = (await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) }))!;
  const result = fresh.result as ApplyResult | null;
  return {
    id: fresh.id,
    kind: fresh.kind,
    status: fresh.status,
    progress: { done: result?.results.filter((r) => r.ok).length ?? 0, total: (fresh.plan as Plan).steps.length },
    outputs: result?.results.flatMap((r) => (r.output ? [r.output] : [])) ?? [],
    error: fresh.error,
    preview: pageOf(fresh.preview ?? "", page),
    revertOf: fresh.revertOf,
    approvalExpiresAt: fresh.approval?.expiresAt ?? null,
    createdAt: fresh.createdAt,
    appliedAt: fresh.appliedAt,
  };
}

function pageOf(text: string, page: number) {
  const lines = text.split("\n");
  const pages = Math.max(1, Math.ceil(lines.length / PREVIEW_PAGE_LINES));
  const body = lines.slice((page - 1) * PREVIEW_PAGE_LINES, page * PREVIEW_PAGE_LINES).join("\n");
  return pages === 1 ? body : `${body}\n（${page}/${pages}ページ。続きは page を指定してください）`;
}

export async function waitForOperation(ctx: Ctx, actor: Actor, operationId: string, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const op = await getOperation(ctx, actor, operationId);
    if (op.status !== "applying" || Date.now() >= deadline) return op;
    await new Promise((r) => setTimeout(r, 500));
  }
}

export async function applyOperation(ctx: Ctx, actor: Actor, operationId: string): Promise<ApplyOutcome> {
  const started = await startApply(ctx, actor, operationId);
  if (started.status === "rejected") return started;
  await waitForOperation(ctx, actor, operationId, Number.POSITIVE_INFINITY);
  const op = (await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) }))!;
  return { status: op.status === "applied" ? "applied" : "failed", result: op.result as ApplyResult, preview: started.preview };
}

export async function setApprovalMode(ctx: Ctx, actor: Actor, guildId: string, mode: ApprovalMode) {
  await loadSnapshot(ctx, actor, guildId);
  const current = await getApprovalMode(ctx, actor, guildId);
  if (mode !== "off" && !approverOf(actor))
    throw new AccessDenied("ローカル版でDM承認を使うには、.env の APPROVER_USER_ID に自分のDiscordユーザーIDを設定してください");
  if (!isLooser(mode, current)) {
    await storeApprovalMode(ctx, actor, guildId, mode);
    return { applied: true as const, mode, from: current };
  }
  return { applied: false as const, mode, from: current, ...(await createOperation(ctx, actor, guildId, "approval_mode", { mode })) };
}

export async function decideApproval(ctx: Ctx, operationId: string, userId: string, approve: boolean) {
  const op = await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) });
  if (!op || op.status !== "awaiting_approval" || !op.approval) return { ok: false as const, message: "この承認リクエストはすでに処理済みです" };
  if (op.approval.approverId !== userId) return { ok: false as const, message: "承認できるのは依頼したユーザーだけです" };
  const settle = (status: "declined" | "superseded", error: string) =>
    ctx.db
      .update(operations)
      .set({ status, error, updatedAt: new Date() })
      .where(and(eq(operations.id, op.id), eq(operations.status, "awaiting_approval")));
  if (Date.parse(op.approval.expiresAt) < Date.now()) {
    await settle("superseded", "承認の期限が切れました");
    return { ok: false as const, message: "承認の期限が切れました。もう一度AIに依頼してください" };
  }
  if (!approve) {
    await settle("declined", "DMで却下されました");
    return { ok: true as const, status: "declined" as const, message: "却下しました" };
  }
  const reset = await ctx.db
    .update(operations)
    .set({ status: "planned" })
    .where(and(eq(operations.id, op.id), eq(operations.status, "awaiting_approval")))
    .returning({ id: operations.id });
  if (!reset.length) return { ok: false as const, message: "この承認リクエストはすでに処理済みです" };
  const actor: Actor = { userId: op.actorUserId, source: op.source };
  const started = await startApply(ctx, actor, op.id, { approved: true });
  if (started.status !== "started") return { ok: false as const, message: started.status === "rejected" ? started.reason : "適用を開始できませんでした" };
  return { ok: true as const, status: "started" as const, message: `承認しました。${started.total}件を適用しています…`, actor };
}

export async function getModuleConfig(ctx: Ctx, guildId: string, module: string): Promise<unknown> {
  const row = await ctx.db.query.moduleConfigs.findFirst({ where: and(eq(moduleConfigs.guildId, guildId), eq(moduleConfigs.module, module)) });
  return row?.config ?? null;
}

async function saveModuleConfig(ctx: Ctx, guildId: string, module: string, config: unknown) {
  if (config === null) {
    await ctx.db.delete(moduleConfigs).where(and(eq(moduleConfigs.guildId, guildId), eq(moduleConfigs.module, module)));
    return;
  }
  await ctx.db.insert(guilds).values({ id: guildId, name: guildId }).onConflictDoNothing();
  const enabled = Boolean((config as { enabled?: boolean }).enabled);
  await ctx.db
    .insert(moduleConfigs)
    .values({ guildId, module, enabled, config })
    .onConflictDoUpdate({ target: [moduleConfigs.guildId, moduleConfigs.module], set: { enabled, config, updatedAt: new Date() } });
}

export const planTicketsSetup = (ctx: Ctx, actor: Actor, guildId: string, config: unknown) =>
  createOperation(ctx, actor, guildId, "module_config", { module: TICKET_MODULE, config });

export async function getTicketsConfig(ctx: Ctx, actor: Actor, guildId: string) {
  await loadSnapshot(ctx, actor, guildId);
  const config = (await getModuleConfig(ctx, guildId, TICKET_MODULE)) as TicketsConfig | null;
  return config ? toTicketsInput(config) : null;
}

export async function listTickets(ctx: Ctx, actor: Actor, guildId: string, status: "open" | "closed" | "all" = "open") {
  await loadSnapshot(ctx, actor, guildId);
  const rows = await ctx.db
    .select()
    .from(tickets)
    .where(status === "all" ? eq(tickets.guildId, guildId) : and(eq(tickets.guildId, guildId), eq(tickets.status, status)))
    .orderBy(desc(tickets.createdAt))
    .limit(100);
  return rows.map((t) => ({
    number: t.number,
    type: t.typeKey,
    status: t.status,
    channelId: t.channelId,
    openerId: t.openerId,
    claimedBy: t.claimedBy,
    createdAt: t.createdAt,
    closedAt: t.closedAt,
  }));
}

export async function getTicketStats(ctx: Ctx, actor: Actor, guildId: string, days = 30) {
  await loadSnapshot(ctx, actor, guildId);
  const stats = await ticketStats(ctx.db, guildId, days);
  const fmt = (ms: number | null) => (ms === null ? null : formatDuration(ms, "ja"));
  return { ...stats, avgFirstResponse: fmt(stats.avgFirstResponseMs), avgResolution: fmt(stats.avgResolutionMs) };
}

export async function revertOperation(ctx: Ctx, actor: Actor, operationId: string) {
  const op = await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) });
  if (!op || op.actorUserId !== actor.userId) throw new AccessDenied("操作が見つかりません");
  if (op.status !== "applied" && op.status !== "failed") throw new AccessDenied(`適用済みの操作だけ元に戻せます (status: ${op.status})`);
  if (!op.before || !op.result) throw new AccessDenied("この操作には適用前の状態が記録されていないため、元に戻せません");
  const revert = buildRevert(op.kind, op.plan as Plan, op.result as ApplyResult, op.before);
  const hasWork = Array.isArray(revert.input) ? revert.input.length > 0 : Object.keys(revert.input as object).length > 0;
  if (!hasWork) return { operationId: null, plan: null, preview: "元に戻せる変更はありません。", notes: revert.notes };
  const planned = await createOperation(ctx, actor, op.guildId, revert.kind, revert.input, op.id);
  return { ...planned, notes: revert.notes };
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

export interface InspectQuery {
  channel?: string;
  role?: string;
  member?: string;
  permission?: PermissionName;
}

export async function inspectPermissions(ctx: Ctx, actor: Actor, guildId: string, q: InspectQuery) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  const channel = q.channel
    ? snap.channels.find((c) => c.id === q.channel || c.name === q.channel || c.name === normalizeChannelName(q.channel!, c.type))
    : undefined;
  if (q.channel && !channel) throw new AccessDenied(`チャンネル「${q.channel}」が見つかりません`);
  const role = q.role ? snap.roles.find((r) => r.id === q.role || r.name === q.role || (q.role === "@everyone" && r.id === guildId)) : undefined;
  if (q.role && !role) throw new AccessDenied(`ロール「${q.role}」が見つかりません`);

  let subject: Subject | undefined;
  let who: string | undefined;
  if (q.member) {
    const m = (await ctx.rest.get(Routes.guildMember(guildId, q.member)).catch(() => null)) as APIGuildMember | null;
    if (!m) throw new AccessDenied(`メンバー ${q.member} が見つかりません`);
    subject = { userId: q.member, roleIds: m.roles };
    who = m.user.username;
  } else if (role) {
    subject = { roleIds: role.id === guildId ? [] : [role.id] };
    who = `ロール「${role.name}」のみを持つメンバー`;
  }
  const flag = q.permission ? PermissionFlagsBits[q.permission] : undefined;

  if (subject && channel) {
    const perms = channelPermissions(snap, subject, channel);
    return {
      subject: who,
      channel: channel.name,
      canView: has(perms, PermissionFlagsBits.ViewChannel),
      ...(flag !== undefined ? { [q.permission!]: has(perms, flag) } : {}),
      permissions: describePermissions(perms),
    };
  }
  if (subject) {
    const visible = snap.channels.filter((c) => c.type !== 4 && has(channelPermissions(snap, subject, c), PermissionFlagsBits.ViewChannel));
    return {
      subject: who,
      serverPermissions: describePermissions(guildPermissions(snap, subject)),
      ...(flag !== undefined ? { [q.permission!]: has(guildPermissions(snap, subject), flag) } : {}),
      visibleChannels: visible.length,
      hiddenChannels: snap.channels.filter((c) => c.type !== 4 && !visible.includes(c)).map((c) => c.name),
    };
  }
  if (channel) {
    const voice = channel.type === 2 || channel.type === 13;
    return {
      view: whoCan(snap, channel, PermissionFlagsBits.ViewChannel),
      [voice ? "connect" : "send"]: whoCan(snap, channel, voice ? PermissionFlagsBits.Connect : PermissionFlagsBits.SendMessages),
      ...(flag !== undefined ? { [q.permission!]: whoCan(snap, channel, flag) } : {}),
    };
  }
  if (flag !== undefined) {
    const granted = snap.roles.filter((r) => has(guildPermissions(snap, { roleIds: r.id === guildId ? [] : [r.id] }), flag));
    return {
      permission: q.permission,
      roles: granted.filter((r) => !isAdministratorRole(snap, r.id)).map((r) => r.name),
      administratorRoles: granted.filter((r) => isAdministratorRole(snap, r.id)).map((r) => r.name),
    };
  }
  throw new AccessDenied("channel・role・member・permission のいずれかを指定してください");
}

export async function listMembers(ctx: Ctx, actor: Actor, guildId: string, select: MemberSelector, limit = 50) {
  const snap = await loadSnapshot(ctx, actor, guildId);
  const roleName = new Map(snap.roles.map((r) => [r.id, r.name]));
  const matched = selectMembers(snap, await fetchAllMembers(ctx.rest, guildId), select);
  return {
    total: matched.length,
    members: matched.slice(0, limit).map((m) => ({
      id: m.user.id,
      username: m.user.username,
      displayName: m.nick ?? m.user.global_name ?? m.user.username,
      bot: m.user.bot ?? false,
      joinedAt: m.joined_at,
      roles: m.roles.map((id) => roleName.get(id) ?? id),
    })),
  };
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
