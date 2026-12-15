import {
  safeFailure,
  assign,
  panelMessage,
  ticketStats,
  TICKET_MODULE,
  type StoredTicketType,
  type TicketsConfig,
  translate,
  type Key,
  type Lang,
} from "@cordpilot/core";
import { moduleConfigs, tickets, type Db } from "@cordpilot/db";
import {
  AttachmentBuilder,
  CategoryChannel,
  ChannelType,
  OverwriteType,
  PermissionFlagsBits,
  Routes,
  TextChannel,
  ThreadChannel,
  type Client,
  type Guild,
  type GuildMember,
  type Message,
  type PermissionResolvable,
} from "discord.js";
import { and, eq, isNotNull, lt, sql } from "drizzle-orm";
import { channelName, channelOverwrites, isStaff, TICKET_MEMBER_ALLOW, ticketLabel } from "./logic";
import { renderTranscript, type TranscriptMessage } from "./transcript";
import { closedDmView, closedView, closeRequestView, logCardView, staffView, ticketView } from "./views";

export type Ticket = typeof tickets.$inferSelect;
type TicketChannel = TextChannel | ThreadChannel;

export class UserFacingError extends Error {}

interface OpenInfo {
  id: string;
  guildId: string;
  typeKey: string;
  openerId: string;
  responded: boolean;
}

const CATEGORY_LIMIT = 50;
const CONFIG_TTL_MS = 15_000;
const ACTIVITY_THROTTLE_MS = 60_000;
const MAX_TRANSCRIPT_MESSAGES = 5000;
const PANEL_REFRESH_DELAY_MS = 30_000;

const permissionName = (flag: bigint) => Object.entries(PermissionFlagsBits).find(([, v]) => v === flag)![0];
export const memberAllow = () => Object.fromEntries(TICKET_MEMBER_ALLOW.map((p) => [permissionName(p), true]));

export class TicketRuntime {
  private configs = new Map<string, { at: number; config: TicketsConfig | null }>();
  private creating = new Set<string>();
  private open = new Map<string, OpenInfo>();
  private lastActivity = new Map<string, number>();
  private panelTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private client: Client,
    private db: Db,
    private caps: { messageContent: boolean },
  ) {}

  async init() {
    const rows = await this.db.select().from(tickets).where(eq(tickets.status, "open"));
    for (const r of rows) this.track(r);
  }

  private track(ticket: Ticket) {
    this.open.set(ticket.channelId, {
      id: ticket.id,
      guildId: ticket.guildId,
      typeKey: ticket.typeKey,
      openerId: ticket.openerId,
      responded: Boolean(ticket.firstResponseAt),
    });
  }

  async config(guildId: string): Promise<TicketsConfig | null> {
    const cached = this.configs.get(guildId);
    if (cached && Date.now() - cached.at < CONFIG_TTL_MS) return cached.config;
    const row = await this.db.query.moduleConfigs.findFirst({
      where: and(eq(moduleConfigs.guildId, guildId), eq(moduleConfigs.module, TICKET_MODULE)),
    });
    const config = (row?.config as TicketsConfig | undefined) ?? null;
    this.configs.set(guildId, { at: Date.now(), config });
    return config;
  }

  typeOf = (config: TicketsConfig | null, ticket: Ticket) => config?.types.find((x) => x.key === ticket.typeKey);
  langOf = (config: TicketsConfig | null): Lang => config?.language ?? "en";

  async byId(id: string) {
    return /^[0-9a-f-]{36}$/.test(id) ? this.db.query.tickets.findFirst({ where: eq(tickets.id, id) }) : undefined;
  }

  async byChannel(channelId: string) {
    return this.db.query.tickets.findFirst({ where: eq(tickets.channelId, channelId) });
  }

  async openOf(guildId: string, openerId: string, typeKey: string) {
    return this.db
      .select()
      .from(tickets)
      .where(
        and(
          eq(tickets.guildId, guildId),
          eq(tickets.openerId, openerId),
          eq(tickets.typeKey, typeKey),
          eq(tickets.status, "open"),
        ),
      );
  }

  staff(member: GuildMember, config: TicketsConfig | null, ticket: Ticket) {
    return isStaff([...member.roles.cache.keys()], member.permissions.bitfield, this.typeOf(config, ticket));
  }

  lockKey = (guildId: string, userId: string) => `${guildId}:${userId}`;

  tryLock(key: string) {
    if (this.creating.has(key)) return false;
    this.creating.add(key);
    return true;
  }

  unlock(key: string) {
    this.creating.delete(key);
  }

  private async update(ticket: Ticket, set: Partial<typeof tickets.$inferInsert>): Promise<Ticket> {
    const [row] = await this.db.update(tickets).set(set).where(eq(tickets.id, ticket.id)).returning();
    return row!;
  }

  async create(
    guild: Guild,
    member: GuildMember,
    config: TicketsConfig,
    type: StoredTicketType,
    answers: { label: string; value: string }[],
  ) {
    const me = await guild.members.fetchMe();
    const lang = config.language;
    const place = await guild.channels.fetch(type.categoryId ?? type.parentChannelId ?? "").catch(() => null);
    const valid = type.mode === "channel" ? place instanceof CategoryChannel : place instanceof TextChannel;
    if (!valid)
      throw new UserFacingError(
        translate(lang, "The place for new tickets no longer exists. Please tell a server admin."),
      );
    const need: [bigint, Key][] = [
      [PermissionFlagsBits.ViewChannel, "View Channel"],
      [PermissionFlagsBits.SendMessages, "Send Messages"],
      ...(type.mode === "channel"
        ? ([
            [PermissionFlagsBits.ManageChannels, "Manage Channels"],
            [PermissionFlagsBits.ManageRoles, "Manage Roles"],
          ] as [bigint, Key][])
        : ([
            [PermissionFlagsBits.CreatePrivateThreads, "Create Private Threads"],
            [PermissionFlagsBits.SendMessagesInThreads, "Send Messages in Threads"],
            [PermissionFlagsBits.ManageThreads, "Manage Threads"],
          ] as [bigint, Key][])),
    ];
    const have = me.permissionsIn(place as TextChannel | CategoryChannel);
    const missing = need
      .filter(([flag]) => !have.has(flag as PermissionResolvable))
      .map(([, name]) => translate(lang, name));
    if (missing.length)
      throw new UserFacingError(
        translate(lang, "The bot is missing these permissions: {perms}. Please tell a server admin.", {
          perms: missing.join(", "),
        }),
      );

    let ticket = await this.reserve(guild.id, member.id, type, answers);
    try {
      const name = channelName(type, ticket.number, member.user.username);
      const reason = `CordPilot ticket ${ticketLabel(ticket.number)}`;
      const channel: TicketChannel =
        type.mode === "channel"
          ? await guild.channels.create({
              name,
              type: ChannelType.GuildText,
              parent: await this.roomIn(place as CategoryChannel),
              permissionOverwrites: channelOverwrites(guild.id, me.id, member.id, type),
              topic: `${ticketLabel(ticket.number)} ${type.label}`,
              reason,
            })
          : await (place as TextChannel).threads.create({
              name,
              type: ChannelType.PrivateThread,
              invitable: false,
              reason,
            });
      if (channel instanceof ThreadChannel) await channel.members.add(member.id);
      ticket = await this.update(ticket, { channelId: channel.id });

      const pings = [...(type.pingStaff ? type.staffRoleIds.map((r) => `<@&${r}>`) : []), `<@${member.id}>`].join(" ");
      const control = await channel.send({
        content: pings,
        ...ticketView(ticket, config, member.displayAvatarURL({ size: 128 })),
        allowedMentions: { roles: type.pingStaff ? type.staffRoleIds : [], users: [member.id] },
      });
      const staffPanel = await channel.send(staffView(ticket, config));
      ticket = await this.update(ticket, { controlMessageId: control.id, staffMessageId: staffPanel.id });
      const card = await this.postCard(guild, config, ticket);
      if (card) ticket = await this.update(ticket, { logMessageId: card });
      this.track(ticket);
      this.schedulePanelRefresh(guild.id);
      return channel;
    } catch (e) {
      const channel = await this.channelOf(ticket);
      await channel?.delete("CordPilot ticket creation failed").catch(() => {});
      await this.db.delete(tickets).where(eq(tickets.id, ticket.id));
      throw e;
    }
  }

  private async reserve(
    guildId: string,
    openerId: string,
    type: StoredTicketType,
    answers: { label: string; value: string }[],
  ): Promise<Ticket> {
    for (let attempt = 0; ; attempt++) {
      const [{ next }] = (await this.db
        .select({ next: sql<number>`coalesce(max(${tickets.number}), 0) + 1` })
        .from(tickets)
        .where(eq(tickets.guildId, guildId))) as [{ next: number }];
      try {
        const [row] = await this.db
          .insert(tickets)
          .values({
            guildId,
            number: Number(next),
            typeKey: type.key,
            mode: type.mode,
            channelId: `pending:${crypto.randomUUID()}`,
            openerId,
            answers,
          })
          .returning();
        return row!;
      } catch (e) {
        const code =
          (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
        if (attempt >= 3 || code !== "23505") throw e;
      }
    }
  }

  // Categories hold at most 50 channels; overflow goes to "<name> 2", "<name> 3", … with the same permissions.
  private async roomIn(category: CategoryChannel): Promise<CategoryChannel> {
    if (category.children.cache.size < CATEGORY_LIMIT) return category;
    const guild = category.guild;
    for (let n = 2; n < 20; n++) {
      const name = `${category.name} ${n}`;
      const existing = guild.channels.cache.find(
        (c): c is CategoryChannel => c instanceof CategoryChannel && c.name === name,
      );
      if (existing && existing.children.cache.size < CATEGORY_LIMIT) return existing;
      if (!existing)
        return guild.channels.create({
          name,
          type: ChannelType.GuildCategory,
          permissionOverwrites: category.permissionOverwrites.cache.map((o) => ({
            id: o.id,
            type: o.type,
            allow: o.allow,
            deny: o.deny,
          })),
          position: category.position + 1,
          reason: "CordPilot ticket overflow",
        });
    }
    return category;
  }

  async channelOf(ticket: Ticket): Promise<TicketChannel | null> {
    if (ticket.channelId.startsWith("pending:")) return null;
    const c = await this.client.channels.fetch(ticket.channelId).catch(() => null);
    return c instanceof TextChannel || c instanceof ThreadChannel ? c : null;
  }

  private async logChannel(guild: Guild, config: TicketsConfig | null) {
    if (!config?.logChannelId) return null;
    const c = await guild.channels.fetch(config.logChannelId).catch(() => null);
    return c instanceof TextChannel ? c : null;
  }

  private async postCard(guild: Guild, config: TicketsConfig, ticket: Ticket) {
    const log = await this.logChannel(guild, config);
    const card = await log?.send(logCardView(ticket, config)).catch(() => null);
    return card?.id ?? null;
  }

  async refresh(ticket: Ticket, config: TicketsConfig | null) {
    const channel = await this.channelOf(ticket);
    if (channel && ticket.controlMessageId) {
      const opener = await this.client.users.fetch(ticket.openerId).catch(() => null);
      await channel.messages
        .edit(ticket.controlMessageId, ticketView(ticket, config, opener?.displayAvatarURL({ size: 128 })))
        .catch(() => {});
    }
    if (channel && ticket.staffMessageId)
      await channel.messages.edit(ticket.staffMessageId, staffView(ticket, config)).catch(() => {});
    if (ticket.logMessageId && config?.logChannelId)
      await this.client.rest
        .patch(Routes.channelMessage(config.logChannelId, ticket.logMessageId), {
          body: logCardView(ticket, config),
        })
        .catch(() => {});
  }

  async claim(ticket: Ticket, userId: string | null, config: TicketsConfig | null) {
    const updated = await assign(this.db, ticket.guildId, {
      op: "assign_ticket",
      number: ticket.number,
      from: ticket.claimedBy,
      to: userId,
    });
    await this.refresh(updated, config);
    const channel = await this.channelOf(ticket);
    const lang = this.langOf(config);
    await channel
      ?.send({
        content: translate(
          lang,
          userId ? "{user} is now handling this ticket." : "{user} is no longer handling this ticket.",
          { user: `<@${userId ?? ticket.claimedBy}>` },
        ),
        allowedMentions: { parse: [] },
      })
      .catch(() => {});
    return updated;
  }

  async setPriority(ticket: Ticket, priority: Ticket["priority"], config: TicketsConfig | null) {
    await this.refresh(await this.update(ticket, { priority }), config);
  }

  async requestClose(ticket: Ticket, byId: string, config: TicketsConfig | null) {
    const deadline = new Date(Date.now() + (this.typeOf(config, ticket)?.closeRequestHours ?? 24) * 3_600_000);
    const channel = await this.channelOf(ticket);
    if (!channel) return;
    const message = await channel.send({
      content: `<@${ticket.openerId}>`,
      ...closeRequestView(ticket, config, deadline),
      allowedMentions: { users: [ticket.openerId] },
    });
    const updated = await this.update(ticket, {
      closeRequest: { by: byId, at: new Date().toISOString(), deadline: deadline.toISOString(), messageId: message.id },
    });
    await this.refresh(updated, config);
  }

  async answerCloseRequest(ticket: Ticket, answer: "resolved" | "notYet", config: TicketsConfig | null) {
    const lang = this.langOf(config);
    const channel = await this.channelOf(ticket);
    if (ticket.closeRequest && channel)
      await channel.messages
        .edit(
          ticket.closeRequest.messageId,
          closeRequestView(ticket, config, new Date(ticket.closeRequest.deadline), answer),
        )
        .catch(() => {});
    if (answer === "resolved")
      return this.close(ticket, ticket.openerId, translate(lang, "The opener confirmed it was resolved"), config);
    await this.refresh(await this.update(ticket, { closeRequest: null }), config);
  }

  async close(ticket: Ticket, actorId: string | null, reason: string | null, config: TicketsConfig | null) {
    const claimed = await this.db
      .update(tickets)
      .set({ status: "closed", closedAt: new Date(), closedBy: actorId, closeReason: reason, closeRequest: null })
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, "open")))
      .returning();
    if (!claimed.length) return;
    let closed = claimed[0]!;
    this.open.delete(ticket.channelId);
    const lang = this.langOf(config);
    const type = this.typeOf(config, ticket);
    const guild = await this.client.guilds.fetch(ticket.guildId);
    const channel = await this.channelOf(ticket);
    if (!channel) return this.markGone(closed, config);

    const file = await this.transcriptFile(closed, channel, guild, config).catch(
      (e) => (console.error("transcript failed", safeFailure(e)), null),
    );
    const saved = Boolean(file) && (await this.postTranscript(guild, config, closed, file!));
    const deleteAfter = type?.deleteAfterHours ?? 24;
    const deleteAt = saved ? new Date(Date.now() + deleteAfter * 3_600_000) : null;
    closed = await this.update(closed, { deleteAt });

    if (type?.transcriptToOpener !== false || type?.rating !== false)
      await this.sendClosedDm(closed, config, guild.name, type?.transcriptToOpener !== false ? file : null);

    if (ticket.closeRequest?.messageId && !reason?.startsWith(translate(lang, "The opener confirmed it was resolved")))
      await channel.messages
        .edit(ticket.closeRequest.messageId, closeRequestView(ticket, config, new Date(), "resolved"))
        .catch(() => {});
    const who = actorId ? `<@${actorId}>` : translate(lang, "automation");
    await channel.send(
      closedView(closed, config, { who, deleteAt: deleteAfter > 0 ? deleteAt : null, transcriptSaved: saved }),
    );
    await this.refresh(closed, config);

    if (channel instanceof ThreadChannel) {
      await channel.members.remove(ticket.openerId).catch(() => {});
      await channel.setLocked(true).catch(() => {});
      await channel.setArchived(true).catch(() => {});
    } else {
      for (const o of channel.permissionOverwrites.cache.values())
        if (o.type === OverwriteType.Member && o.id !== this.client.user!.id)
          await o.delete("CordPilot ticket closed").catch(() => {});
      void channel.setName(`closed-${channel.name}`.slice(0, 100)).catch(() => {});
    }
    this.schedulePanelRefresh(ticket.guildId);
    if (saved && deleteAfter === 0) await this.remove(closed, config);
  }

  private async postTranscript(guild: Guild, config: TicketsConfig | null, ticket: Ticket, file: AttachmentBuilder) {
    const log = await this.logChannel(guild, config);
    if (!log) return true;
    const sent = await log
      .send({
        content: translate(this.langOf(config), "Transcript of {ticket}", { ticket: ticketLabel(ticket.number) }),
        files: [file],
        allowedMentions: { parse: [] },
        ...(ticket.logMessageId ? { reply: { messageReference: ticket.logMessageId, failIfNotExists: false } } : {}),
      })
      .catch(() => null);
    return Boolean(sent);
  }

  private async sendClosedDm(
    ticket: Ticket,
    config: TicketsConfig | null,
    guildName: string,
    file: AttachmentBuilder | null,
  ) {
    const user = await this.client.users.fetch(ticket.openerId).catch(() => null);
    await user
      ?.send({ ...closedDmView(ticket, config, guildName, file?.name ?? null), files: file ? [file] : [] })
      .catch(() => {});
  }

  async reopen(ticket: Ticket, config: TicketsConfig | null) {
    const updated = await this.db
      .update(tickets)
      .set({
        status: "open",
        closedAt: null,
        closedBy: null,
        closeReason: null,
        deleteAt: null,
        lastActivityAt: new Date(),
      })
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, "closed")))
      .returning();
    if (!updated.length) return;
    const reopened = updated[0]!;
    const channel = await this.channelOf(ticket);
    if (!channel) return this.markGone(reopened, config);
    if (channel instanceof ThreadChannel) {
      await channel.setArchived(false);
      await channel.setLocked(false);
      await channel.members.add(ticket.openerId).catch(() => {});
    } else {
      await channel.permissionOverwrites.edit(ticket.openerId, memberAllow(), { reason: "CordPilot ticket reopened" });
      void channel.setName(channel.name.replace(/^closed-/, "")).catch(() => {});
    }
    this.track(reopened);
    await this.refresh(reopened, config);
    this.schedulePanelRefresh(ticket.guildId);
  }

  async remove(ticket: Ticket, config: TicketsConfig | null) {
    const updated = await this.db
      .update(tickets)
      .set({ status: "deleted", deleteAt: null })
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, ticket.status)))
      .returning();
    if (!updated.length) return;
    this.open.delete(ticket.channelId);
    const channel = await this.channelOf(ticket);
    await channel?.delete("CordPilot ticket deleted").catch(() => {});
    await this.refresh(updated[0]!, config);
  }

  private async markGone(ticket: Ticket, config: TicketsConfig | null) {
    const updated = await this.update(ticket, { status: "deleted", deleteAt: null });
    this.open.delete(ticket.channelId);
    await this.refresh(updated, config);
  }

  async rate(ticket: Ticket, rating: number | null, feedback: string | null, config: TicketsConfig | null) {
    const updated = await this.update(ticket, {
      ...(rating !== null ? { rating } : {}),
      ...(feedback !== null ? { feedback } : {}),
    });
    await this.refresh(updated, config);
    return updated;
  }

  async transcriptFile(ticket: Ticket, channel: TicketChannel, guild: Guild, config: TicketsConfig | null) {
    const collected: Message[] = [];
    for (let before: string | undefined; collected.length < MAX_TRANSCRIPT_MESSAGES;) {
      const page = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
      collected.push(...page.values());
      if (page.size < 100) break;
      before = page.lastKey();
    }
    const messages: TranscriptMessage[] = collected.reverse().map((m) => ({
      author: m.member?.displayName ?? m.author.username,
      avatarUrl: m.author.displayAvatarURL({ size: 64 }),
      bot: m.author.bot,
      at: m.createdAt,
      content: [m.content, ...componentText(m)].filter(Boolean).join("\n"),
      attachments: [...m.attachments.values()].map((a) => ({ name: a.name, url: a.url })),
      embeds: m.embeds.map((e) => ({ title: e.title ?? undefined, description: e.description ?? undefined })),
    }));
    const opener = await this.client.users.fetch(ticket.openerId).catch(() => null);
    const lang = this.langOf(config);
    const type = this.typeOf(config, ticket);
    const html = renderTranscript(
      {
        lang,
        guild: guild.name,
        ticket: ticketLabel(ticket.number),
        type: type?.label ?? ticket.typeKey,
        opener: opener?.username ?? ticket.openerId,
        ...(this.caps.messageContent
          ? {}
          : {
              note: translate(
                lang,
                "The bot's Message Content intent is disabled, so other people's message text is not included.",
              ),
            }),
      },
      messages,
    );
    return new AttachmentBuilder(Buffer.from(html, "utf8"), {
      name: `transcript-${String(ticket.number).padStart(4, "0")}.html`,
    });
  }

  noteActivity(message: Message) {
    const info = this.open.get(message.channelId);
    if (!info || message.author.bot) return;
    if (!info.responded && message.author.id !== info.openerId && message.member) {
      void this.config(info.guildId)
        .then(async (config) => {
          const type = config?.types.find((x) => x.key === info.typeKey);
          if (!isStaff([...message.member!.roles.cache.keys()], message.member!.permissions.bitfield, type)) return;
          info.responded = true;
          const [updated] = await this.db
            .update(tickets)
            .set({ firstResponseAt: message.createdAt })
            .where(and(eq(tickets.id, info.id), sql`${tickets.firstResponseAt} is null`))
            .returning();
          if (updated) await this.refresh(updated, config);
        })
        .catch((e) => console.error("first response failed", safeFailure(e)));
    }
    if (Date.now() - (this.lastActivity.get(message.channelId) ?? 0) < ACTIVITY_THROTTLE_MS) return;
    this.lastActivity.set(message.channelId, Date.now());
    void this.db
      .update(tickets)
      .set({ lastActivityAt: new Date() })
      .where(eq(tickets.channelId, message.channelId))
      .catch(() => {});
  }

  async onMemberLeave(guildId: string, userId: string) {
    const config = await this.config(guildId);
    const open = await this.db
      .select()
      .from(tickets)
      .where(and(eq(tickets.guildId, guildId), eq(tickets.openerId, userId), eq(tickets.status, "open")));
    for (const ticket of open)
      if (this.typeOf(config, ticket)?.closeOnLeave !== false)
        await this.close(
          ticket,
          null,
          translate(this.langOf(config), "Closed automatically because the opener left"),
          config,
        );
  }

  async onThreadArchived(threadId: string) {
    if (!this.open.has(threadId)) return;
    const ticket = await this.byChannel(threadId);
    const config = ticket ? await this.config(ticket.guildId) : null;
    if (ticket?.status === "open")
      await this.close(ticket, null, translate(this.langOf(config), "Closed automatically after inactivity"), config);
  }

  async onChannelGone(channelId: string) {
    const ticket = await this.byChannel(channelId);
    if (ticket && ticket.status !== "deleted") await this.markGone(ticket, await this.config(ticket.guildId));
  }

  schedulePanelRefresh(guildId: string) {
    if (this.panelTimers.has(guildId)) return;
    this.panelTimers.set(
      guildId,
      setTimeout(() => {
        this.panelTimers.delete(guildId);
        void this.refreshPanels(guildId).catch((e) => console.error("panel refresh failed", safeFailure(e)));
      }, PANEL_REFRESH_DELAY_MS),
    );
  }

  async refreshPanels(guildId: string) {
    const config = await this.config(guildId);
    const panels = config?.panels.filter((p) => p.showStats && p.messageId && p.rendered) ?? [];
    if (!config || !panels.length) return;
    const guild = await this.client.guilds.fetch(guildId);
    const stats = await ticketStats(this.db, guildId, 30);
    for (const panel of panels)
      await this.client.rest
        .patch(Routes.channelMessage(panel.channelId, panel.messageId!), {
          body: panelMessage(panel, config.types, {
            lang: config.language,
            iconUrl: guild.iconURL({ size: 128 }),
            stats: { open: stats.open, avgFirstResponseMs: stats.avgFirstResponseMs },
          }),
        })
        .catch(() => {});
  }

  private assignments = new Map<string, string | null>();

  async sweep() {
    const now = new Date();
    const due = await this.db
      .select()
      .from(tickets)
      .where(and(eq(tickets.status, "closed"), isNotNull(tickets.deleteAt), lt(tickets.deleteAt, now)));
    for (const ticket of due)
      if (this.client.guilds.cache.has(ticket.guildId)) await this.remove(ticket, await this.config(ticket.guildId));

    const open = await this.db.select().from(tickets).where(eq(tickets.status, "open"));
    const previous = this.assignments;
    this.assignments = new Map(open.map((t) => [t.id, t.claimedBy]));
    for (const ticket of open) {
      if (!this.client.guilds.cache.has(ticket.guildId)) continue;
      const config = await this.config(ticket.guildId);
      const lang = this.langOf(config);
      const type = this.typeOf(config, ticket);
      if ((previous.get(ticket.id) ?? null) !== ticket.claimedBy) await this.refresh(ticket, config);
      if (ticket.closeRequest && Date.parse(ticket.closeRequest.deadline) < now.getTime())
        await this.close(
          ticket,
          null,
          translate(lang, "Closed automatically: no answer to the resolution check"),
          config,
        );
      else if (type?.inactiveHours && now.getTime() - ticket.lastActivityAt.getTime() > type.inactiveHours * 3_600_000)
        await this.close(ticket, null, translate(lang, "Closed automatically after inactivity"), config);
    }
  }
}

// Components V2 messages carry no content/embeds, so their text lives in the component tree.
export function componentText(message: Pick<Message, "components">): string[] {
  const out: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const n = node as { type?: number; content?: string; components?: unknown[]; accessory?: unknown };
    if (n.type === 10 && n.content) out.push(n.content);
    n.components?.forEach(walk);
    walk(n.accessory);
  };
  for (const c of message.components) walk("toJSON" in c ? (c as { toJSON(): unknown }).toJSON() : c);
  return out;
}
