import { t } from "./i18n";
import {
  PermissionFlagsBits,
  Routes,
  type APIBan,
  type APIExtendedInvite,
  type APIGuildScheduledEvent,
  type APIGuildScheduledEventUser,
  type APIGuildMember,
  type APIMessage,
  type APITemplate,
  type APIWebhook,
} from "discord-api-types/v10";
import type { AccessSnapshot } from "./snapshot";
import { AccessDenied, loadAccess, loadSnapshot, type Actor, type Ctx } from "./access";
import { fetchAllMembers, selectMembers } from "./members-bulk";
import { pollResults } from "./modules/polls";
import { findChannelId, visibleThreads } from "./operations/resources";
import type { MemberSelector } from "./plan";
import {
  canUseChannel,
  channelPermissions,
  describePermissions,
  guildPermissions,
  isAdministratorRole,
  whoCan,
  type Subject,
} from "./effective";
import { fromBits, has, type PermissionName } from "./permissions";
import { normalizeChannelName } from "./plan/channels";
import { serverStructure, type StructureOptions } from "./structure";

export async function getServerStructure(ctx: Ctx, actor: Actor, guildId: string, opts: StructureOptions = {}) {
  return serverStructure(await loadSnapshot(ctx, actor, guildId), opts);
}

export async function findMembers(ctx: Ctx, actor: Actor, guildId: string, query: string, limit = 10) {
  const snap = await loadAccess(ctx, actor, guildId);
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
  await loadAccess(ctx, actor, guildId);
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
  const snap = await loadAccess(ctx, actor, guildId);
  if (snap.actor && !has(BigInt(snap.actor.permissions), PermissionFlagsBits.ManageWebhooks))
    throw new AccessDenied(t("You need the ManageWebhooks permission"));
  const channelName = new Map(snap.channels.map((c) => [c.id, c.name]));
  const hooks = (await ctx.rest.get(Routes.guildWebhooks(guildId))) as APIWebhook[];
  return hooks
    .filter((w) => w.channel_id && canUseChannel(snap, w.channel_id, PermissionFlagsBits.ManageWebhooks))
    .map((w) => ({
      id: w.id,
      name: w.name,
      channel: channelName.get(w.channel_id ?? "") ?? w.channel_id,
      createdBy: w.user?.username,
    }));
}

export async function listEvents(ctx: Ctx, actor: Actor, guildId: string) {
  const snap = await loadAccess(ctx, actor, guildId);
  const all = (await ctx.rest.get(Routes.guildScheduledEvents(guildId), {
    query: new URLSearchParams({ with_user_count: "true" }),
  })) as APIGuildScheduledEvent[];
  const events = all.filter((e) => !e.channel_id || canUseChannel(snap, e.channel_id));
  const status = ["", "scheduled", "active", "completed", "canceled"];
  return events.map((e) => ({
    id: e.id,
    name: e.name,
    start: e.scheduled_start_time,
    end: e.scheduled_end_time,
    status: status[e.status],
    channelId: e.channel_id,
    location: e.entity_metadata?.location,
    description: e.description,
    repeats: !!e.recurrence_rule,
    interested: e.user_count ?? 0,
  }));
}

export async function listEventUsers(ctx: Ctx, actor: Actor, guildId: string, eventId: string) {
  const snap = await loadAccess(ctx, actor, guildId);
  const event = (await ctx.rest.get(Routes.guildScheduledEvent(guildId, eventId))) as APIGuildScheduledEvent;
  if (event.channel_id && !canUseChannel(snap, event.channel_id))
    throw new AccessDenied(t("You can't see the channel of this event"));
  const users = (await ctx.rest.get(Routes.guildScheduledEventUsers(guildId, eventId), {
    query: new URLSearchParams({ limit: "100", with_member: "true" }),
  })) as APIGuildScheduledEventUser[];
  return {
    event: event.name,
    users: users.map(({ user, member }) => ({
      id: user.id,
      name: member?.nick ?? user.global_name ?? user.username,
    })),
    more: users.length === 100,
  };
}

export async function listTemplates(ctx: Ctx, actor: Actor, guildId: string) {
  await loadAccess(ctx, actor, guildId);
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
  const snap = await loadAccess(ctx, actor, guildId);
  const threads = await visibleThreads(ctx.rest, snap);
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
  const snap = await loadAccess(ctx, actor, guildId);
  const threads = await visibleThreads(ctx.rest, snap);
  const channelId = findChannelId(
    snap,
    threads.map((t) => ({ id: t.id, parentId: t.parent_id ?? null })),
    channel,
  );
  if (!channelId) throw new AccessDenied(t('The channel "{channel}" was not found', { channel }));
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
    ...(m.poll ? { poll: pollResults(m.poll) } : {}),
  }));
}

interface InspectQuery {
  channel?: string;
  role?: string;
  member?: string;
  permission?: PermissionName;
}

export async function inspectPermissions(ctx: Ctx, actor: Actor, guildId: string, q: InspectQuery) {
  const snap = await loadAccess(ctx, actor, guildId);
  const { channel, subject, who } = await resolveSubject(ctx, snap, q);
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
    const visible = snap.channels.filter(
      (c) => c.type !== 4 && has(channelPermissions(snap, subject, c), PermissionFlagsBits.ViewChannel),
    );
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
      [voice ? "connect" : "send"]: whoCan(
        snap,
        channel,
        voice ? PermissionFlagsBits.Connect : PermissionFlagsBits.SendMessages,
      ),
      ...(flag !== undefined ? { [q.permission!]: whoCan(snap, channel, flag) } : {}),
    };
  }
  if (flag !== undefined) {
    const granted = snap.roles.filter((r) =>
      has(guildPermissions(snap, { roleIds: r.id === guildId ? [] : [r.id] }), flag),
    );
    return {
      permission: q.permission,
      roles: granted.filter((r) => !isAdministratorRole(snap, r.id)).map((r) => r.name),
      administratorRoles: granted.filter((r) => isAdministratorRole(snap, r.id)).map((r) => r.name),
    };
  }
  throw new AccessDenied(t("Set channel, role, member or permission"));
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
  const snap = await loadAccess(ctx, actor, guildId);
  if (snap.actor && !has(BigInt(snap.actor.permissions), PermissionFlagsBits.BanMembers))
    throw new AccessDenied(t("You need the BanMembers permission"));
  const bans = (await ctx.rest.get(Routes.guildBans(guildId), {
    query: new URLSearchParams({ limit: "100" }),
  })) as APIBan[];
  return bans.map((b) => ({ id: b.user.id, username: b.user.username, reason: b.reason }));
}

async function resolveSubject(ctx: Ctx, snap: AccessSnapshot, q: InspectQuery) {
  const guildId = snap.guild.id;
  const channel = q.channel
    ? (snap.channels.find((c) => c.id === q.channel) ??
      snap.channels.find((c) => c.name === q.channel || c.name === normalizeChannelName(q.channel!, c.type)))
    : undefined;
  if (q.channel && !channel) throw new AccessDenied(t('The channel "{channel}" was not found', { channel: q.channel }));
  const role = q.role
    ? (snap.roles.find((r) => r.id === q.role) ??
      snap.roles.find((r) => r.name === q.role || (q.role === "@everyone" && r.id === guildId)))
    : undefined;
  if (q.role && !role) throw new AccessDenied(t('The role "{role}" was not found', { role: q.role }));

  let subject: Subject | undefined;
  let who: string | undefined;
  if (q.member) {
    const m = (await ctx.rest.get(Routes.guildMember(guildId, q.member)).catch(() => null)) as APIGuildMember | null;
    if (!m) throw new AccessDenied(t("The member {member} was not found", { member: q.member }));
    subject = { userId: q.member, roleIds: m.roles };
    who = m.user.username;
  } else if (role) {
    subject = { roleIds: role.id === guildId ? [] : [role.id] };
    who = t('Members with only the role "{name}"', { name: role.name });
  }
  return { channel, subject, who };
}

export async function comparePermissions(
  ctx: Ctx,
  actor: Actor,
  guildId: string,
  q: { left: string; channel?: string; role?: string; member?: string },
) {
  const snap = await loadAccess(ctx, actor, guildId);
  return Promise.all(
    [{ role: q.left, channel: q.channel }, q].map(async (query) => {
      const { channel, subject } = await resolveSubject(ctx, snap, query);
      if (!subject) throw new AccessDenied(t("There is nothing to compare with"));
      return fromBits(channel ? channelPermissions(snap, subject, channel) : guildPermissions(snap, subject));
    }),
  );
}

export async function channelView(ctx: Ctx, actor: Actor, guildId: string, q: { member: string } | { role: string }) {
  const snap = await loadAccess(ctx, actor, guildId);
  const { subject, who } = await resolveSubject(ctx, snap, q);
  if (!subject || !who) throw new AccessDenied(t("It was not found"));
  const channels = snap.channels.flatMap((c) => {
    if (c.type === 4) return [];
    const bits = channelPermissions(snap, subject, c);
    if (!has(bits, PermissionFlagsBits.ViewChannel)) return [];
    return [
      {
        id: c.id,
        readOnly: !has(
          bits,
          c.type === 2 || c.type === 13 ? PermissionFlagsBits.Connect : PermissionFlagsBits.SendMessages,
        ),
      },
    ];
  });
  return { who, channels };
}
