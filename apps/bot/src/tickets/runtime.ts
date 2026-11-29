import { TICKET_MODULE, type StoredTicketType, type TicketsConfig } from "@cordpilot/core";
import { moduleConfigs, tickets, type Db } from "@cordpilot/db";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  CategoryChannel,
  ChannelType,
  OverwriteType,
  PermissionFlagsBits,
  TextChannel,
  ThreadChannel,
  type Client,
  type Guild,
  type GuildMember,
  type Message,
  type PermissionResolvable,
} from "discord.js";
import { and, eq, isNotNull, lt, sql } from "drizzle-orm";
import { t, type Lang } from "../i18n";
import { embed, relativeTime } from "../ui";
import { channelName, channelOverwrites, customId, isStaff, TICKET_MEMBER_ALLOW, ticketLabel } from "./logic";
import { renderTranscript, type TranscriptMessage } from "./transcript";

export type Ticket = typeof tickets.$inferSelect;
type TicketChannel = TextChannel | ThreadChannel;

export class UserFacingError extends Error {}

const CATEGORY_LIMIT = 50;
const CONFIG_TTL_MS = 15_000;
const ACTIVITY_THROTTLE_MS = 60_000;
const MAX_TRANSCRIPT_MESSAGES = 5000;

export class TicketRuntime {
  private configs = new Map<string, { at: number; config: TicketsConfig | null }>();
  private creating = new Set<string>();
  private openChannels = new Set<string>();
  private lastActivity = new Map<string, number>();

  constructor(
    private client: Client,
    private db: Db,
    private caps: { messageContent: boolean },
  ) {}

  async init() {
    const rows = await this.db.select({ channelId: tickets.channelId }).from(tickets).where(eq(tickets.status, "open"));
    for (const r of rows) this.openChannels.add(r.channelId);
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
      .where(and(eq(tickets.guildId, guildId), eq(tickets.openerId, openerId), eq(tickets.typeKey, typeKey), eq(tickets.status, "open")));
  }

  staff(member: GuildMember, config: TicketsConfig | null, ticket: Ticket) {
    const type = config?.types.find((x) => x.key === ticket.typeKey);
    return isStaff([...member.roles.cache.keys()], member.permissions.bitfield, type);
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

  private missing(member: GuildMember, channel: TextChannel | CategoryChannel, perms: [bigint, string][]) {
    const have = member.permissionsIn(channel);
    return perms.filter(([flag]) => !have.has(flag as PermissionResolvable)).map(([, name]) => name);
  }

  async create(guild: Guild, member: GuildMember, config: TicketsConfig, type: StoredTicketType, answers: { label: string; value: string }[]) {
    const me = await guild.members.fetchMe();
    const lang = config.language;
    const place = await guild.channels.fetch(type.categoryId ?? type.parentChannelId ?? "").catch(() => null);
    if (type.mode === "channel" && !(place instanceof CategoryChannel)) throw new UserFacingError(t(lang, "missingPlace", { place: type.categoryId ?? "?" }));
    if (type.mode === "thread" && !(place instanceof TextChannel)) throw new UserFacingError(t(lang, "missingPlace", { place: type.parentChannelId ?? "?" }));
    const missing = this.missing(me, place as TextChannel | CategoryChannel, [
      [PermissionFlagsBits.ViewChannel, "View Channel"],
      [PermissionFlagsBits.SendMessages, "Send Messages"],
      [PermissionFlagsBits.EmbedLinks, "Embed Links"],
      ...(type.mode === "channel"
        ? ([
            [PermissionFlagsBits.ManageChannels, "Manage Channels"],
            [PermissionFlagsBits.ManageRoles, "Manage Roles"],
          ] as [bigint, string][])
        : ([
            [PermissionFlagsBits.CreatePrivateThreads, "Create Private Threads"],
            [PermissionFlagsBits.SendMessagesInThreads, "Send Messages in Threads"],
            [PermissionFlagsBits.ManageThreads, "Manage Threads"],
          ] as [bigint, string][])),
    ]);
    if (missing.length) throw new UserFacingError(t(lang, "missingPerms", { perms: missing.join(", ") }));

    const ticket = await this.reserve(guild.id, member.id, type, answers);
    try {
      const name = channelName(type, ticket.number, member.user.username);
      const channel: TicketChannel =
        type.mode === "channel"
          ? await guild.channels.create({
              name,
              type: ChannelType.GuildText,
              parent: await this.roomIn(place as CategoryChannel),
              permissionOverwrites: channelOverwrites(guild.id, me.id, member.id, type),
              topic: `${ticketLabel(ticket.number)} ${type.label}`,
              reason: `CordPilot ticket ${ticketLabel(ticket.number)}`,
            })
          : await (place as TextChannel).threads.create({ name, type: ChannelType.PrivateThread, invitable: false, reason: `CordPilot ticket ${ticketLabel(ticket.number)}` });
      if (channel instanceof ThreadChannel) await channel.members.add(member.id);
      const opened = { ...ticket, channelId: channel.id };
      const control = await channel.send({
        content: [type.pingStaff ? type.staffRoleIds.map((r) => `<@&${r}>`).join(" ") : "", `<@${member.id}>`].filter(Boolean).join(" "),
        allowedMentions: { roles: type.pingStaff ? type.staffRoleIds : [], users: [member.id] },
        ...this.controlMessage(opened, type, lang),
      });
      await this.db.update(tickets).set({ channelId: channel.id, controlMessageId: control.id }).where(eq(tickets.id, ticket.id));
      this.openChannels.add(channel.id);
      await this.log(guild, config, t(lang, "logCreated", { ticket: `<#${channel.id}>`, user: `<@${member.id}>`, type: type.label }), "brand");
      return channel;
    } catch (e) {
      await this.db.delete(tickets).where(eq(tickets.id, ticket.id));
      throw e;
    }
  }

  private async reserve(guildId: string, openerId: string, type: StoredTicketType, answers: { label: string; value: string }[]): Promise<Ticket> {
    for (let attempt = 0; ; attempt++) {
      const [{ next }] = (await this.db
        .select({ next: sql<number>`coalesce(max(${tickets.number}), 0) + 1` })
        .from(tickets)
        .where(eq(tickets.guildId, guildId))) as [{ next: number }];
      try {
        const [row] = await this.db
          .insert(tickets)
          .values({ guildId, number: Number(next), typeKey: type.key, mode: type.mode, channelId: `pending:${crypto.randomUUID()}`, openerId, answers })
          .returning();
        return row!;
      } catch (e) {
        if (attempt >= 3 || !String((e as { code?: string }).code ?? (e as { cause?: { code?: string } }).cause?.code).includes("23505")) throw e;
      }
    }
  }

  // Categories hold at most 50 channels; overflow goes to "<name> 2", "<name> 3", … with the same permissions.
  private async roomIn(category: CategoryChannel): Promise<CategoryChannel> {
    if (category.children.cache.size < CATEGORY_LIMIT) return category;
    const guild = category.guild;
    for (let n = 2; n < 20; n++) {
      const name = `${category.name} ${n}`;
      const existing = guild.channels.cache.find((c): c is CategoryChannel => c instanceof CategoryChannel && c.name === name);
      if (existing && existing.children.cache.size < CATEGORY_LIMIT) return existing;
      if (!existing)
        return guild.channels.create({
          name,
          type: ChannelType.GuildCategory,
          permissionOverwrites: category.permissionOverwrites.cache.map((o) => ({ id: o.id, type: o.type, allow: o.allow, deny: o.deny })),
          position: category.position + 1,
          reason: "CordPilot ticket overflow",
        });
    }
    return category;
  }

  controlMessage(ticket: Ticket, type: StoredTicketType | undefined, lang: Lang) {
    const e = embed(
      "brand",
      `${ticketLabel(ticket.number)}  ${type?.emoji ? `${type.emoji} ` : ""}${type?.label ?? ticket.typeKey}`,
      type?.welcomeMessage ?? t(lang, "welcomeDefault"),
      [
        { name: t(lang, "openedBy"), value: `<@${ticket.openerId}>`, inline: true },
        { name: t(lang, "claimedBy"), value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : t(lang, "unclaimed"), inline: true },
        ...ticket.answers.map((a) => ({ name: a.label, value: a.value.slice(0, 1024) || "—" })),
      ],
    );
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      ticket.claimedBy
        ? new ButtonBuilder().setCustomId(customId.ticket("unclaim", ticket.id)).setLabel(t(lang, "unclaim")).setEmoji("↩️").setStyle(ButtonStyle.Secondary)
        : new ButtonBuilder().setCustomId(customId.ticket("claim", ticket.id)).setLabel(t(lang, "claim")).setEmoji("🙋").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(customId.ticket("closeRequest", ticket.id)).setLabel(t(lang, "closeRequest")).setEmoji("✅").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(customId.ticket("close", ticket.id)).setLabel(t(lang, "close")).setEmoji("🔒").setStyle(ButtonStyle.Danger),
    );
    return { embeds: [e], components: [row] };
  }

  async channelOf(ticket: Ticket): Promise<TicketChannel | null> {
    const c = await this.client.channels.fetch(ticket.channelId).catch(() => null);
    return c instanceof TextChannel || c instanceof ThreadChannel ? c : null;
  }

  async refreshControl(ticket: Ticket, config: TicketsConfig | null) {
    const channel = await this.channelOf(ticket);
    if (!channel || !ticket.controlMessageId) return;
    const message = await channel.messages.fetch(ticket.controlMessageId).catch(() => null);
    const type = config?.types.find((x) => x.key === ticket.typeKey);
    await message?.edit(this.controlMessage(ticket, type, config?.language ?? "ja"));
  }

  async claim(ticket: Ticket, userId: string | null, config: TicketsConfig | null) {
    const [updated] = await this.db.update(tickets).set({ claimedBy: userId }).where(eq(tickets.id, ticket.id)).returning();
    await this.refreshControl(updated!, config);
    const guild = await this.client.guilds.fetch(ticket.guildId);
    if (userId) await this.log(guild, config, t(config?.language ?? "ja", "logClaimed", { ticket: `<#${ticket.channelId}>`, user: `<@${userId}>` }), "brand");
    return updated!;
  }

  async requestClose(ticket: Ticket, byId: string, config: TicketsConfig | null) {
    const lang = config?.language ?? "ja";
    const type = config?.types.find((x) => x.key === ticket.typeKey);
    const deadline = new Date(Date.now() + (type?.closeRequestHours ?? 24) * 3_600_000);
    const channel = await this.channelOf(ticket);
    if (!channel) return;
    const message = await channel.send({
      content: t(lang, "closeRequestText", { opener: `<@${ticket.openerId}>`, time: relativeTime(deadline) }),
      allowedMentions: { users: [ticket.openerId] },
      components: [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setCustomId(customId.ticket("resolved", ticket.id)).setLabel(t(lang, "resolved")).setEmoji("✅").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(customId.ticket("notYet", ticket.id)).setLabel(t(lang, "notYet")).setEmoji("💬").setStyle(ButtonStyle.Secondary),
        ),
      ],
    });
    await this.db
      .update(tickets)
      .set({ closeRequest: { by: byId, at: new Date().toISOString(), deadline: deadline.toISOString(), messageId: message.id } })
      .where(eq(tickets.id, ticket.id));
  }

  async clearCloseRequest(ticket: Ticket) {
    await this.db.update(tickets).set({ closeRequest: null }).where(eq(tickets.id, ticket.id));
  }

  async close(ticket: Ticket, actorId: string | null, reason: string | null, config: TicketsConfig | null) {
    const claimed = await this.db
      .update(tickets)
      .set({ status: "closed" })
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, "open")))
      .returning();
    if (!claimed.length) return;
    this.openChannels.delete(ticket.channelId);
    const lang = config?.language ?? "ja";
    const type = config?.types.find((x) => x.key === ticket.typeKey);
    const guild = await this.client.guilds.fetch(ticket.guildId);
    const channel = await this.channelOf(ticket);
    const deleteAfter = type?.deleteAfterHours ?? 24;
    const deleteAt = new Date(Date.now() + deleteAfter * 3_600_000);
    await this.db
      .update(tickets)
      .set({ closedAt: new Date(), closedBy: actorId, closeReason: reason, closeRequest: null, deleteAt })
      .where(eq(tickets.id, ticket.id));
    if (!channel) return this.markGone(ticket, guild, config);

    const who = actorId ? `<@${actorId}>` : t(lang, "system");
    const file = await this.transcriptFile(ticket, channel, guild, type).catch(() => null);
    await this.log(guild, config, t(lang, "logClosed", { ticket: ticketLabel(ticket.number), user: who, reason: reason ?? t(lang, "noReason") }), "muted", file);
    if (file && type?.transcriptToOpener !== false) {
      const opener = await this.client.users.fetch(ticket.openerId).catch(() => null);
      await opener?.send({ content: t(lang, "transcriptDm", { guild: guild.name, number: ticketLabel(ticket.number), type: type?.label ?? ticket.typeKey }), files: [file] }).catch(() => {});
    }

    if (ticket.closeRequest?.messageId) await channel.messages.edit(ticket.closeRequest.messageId, { components: [] }).catch(() => {});
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(customId.ticket("reopen", ticket.id)).setLabel(t(lang, "reopen")).setEmoji("🔓").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(customId.ticket("transcript", ticket.id)).setLabel(t(lang, "transcript")).setEmoji("📄").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(customId.ticket("delete", ticket.id)).setLabel(t(lang, "delete")).setEmoji("🗑️").setStyle(ButtonStyle.Danger),
    );
    await channel.send({
      embeds: [
        embed("muted", t(lang, "closedTitle"), deleteAfter > 0 ? t(lang, "deleteAt", { time: relativeTime(deleteAt) }) : undefined, [
          { name: t(lang, "closedBy"), value: who, inline: true },
          { name: t(lang, "reason"), value: reason || t(lang, "noReason"), inline: true },
        ]),
      ],
      components: deleteAfter > 0 ? [row] : [],
    });

    if (channel instanceof ThreadChannel) {
      await channel.members.remove(ticket.openerId).catch(() => {});
      await channel.setLocked(true).catch(() => {});
      await channel.setArchived(true).catch(() => {});
    } else {
      for (const o of channel.permissionOverwrites.cache.values())
        if (o.type === OverwriteType.Member && o.id !== this.client.user!.id) await o.delete("CordPilot ticket closed").catch(() => {});
      void channel.setName(`closed-${channel.name}`.slice(0, 100)).catch(() => {});
    }
    if (deleteAfter === 0) await this.remove({ ...ticket, status: "closed" }, config);
  }

  async reopen(ticket: Ticket, actorId: string, config: TicketsConfig | null) {
    const updated = await this.db
      .update(tickets)
      .set({ status: "open", closedAt: null, closedBy: null, closeReason: null, deleteAt: null, lastActivityAt: new Date() })
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, "closed")))
      .returning();
    if (!updated.length) return;
    const lang = config?.language ?? "ja";
    const channel = await this.channelOf(ticket);
    const guild = await this.client.guilds.fetch(ticket.guildId);
    if (!channel) return this.markGone(ticket, guild, config);
    if (channel instanceof ThreadChannel) {
      await channel.setArchived(false);
      await channel.setLocked(false);
      await channel.members.add(ticket.openerId).catch(() => {});
    } else {
      await channel.permissionOverwrites.edit(ticket.openerId, Object.fromEntries(TICKET_MEMBER_ALLOW.map((p) => [permissionName(p), true])), {
        reason: "CordPilot ticket reopened",
      });
      void channel.setName(channel.name.replace(/^closed-/, "")).catch(() => {});
    }
    this.openChannels.add(channel.id);
    await channel.send({ content: t(lang, "reopenedNow", { user: `<@${actorId}>` }), allowedMentions: { parse: [] } });
    await this.log(guild, config, t(lang, "logReopened", { ticket: `<#${ticket.channelId}>`, user: `<@${actorId}>` }), "brand");
  }

  async remove(ticket: Ticket, config: TicketsConfig | null) {
    const updated = await this.db
      .update(tickets)
      .set({ status: "deleted", deleteAt: null })
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, ticket.status)))
      .returning();
    if (!updated.length) return;
    this.openChannels.delete(ticket.channelId);
    const channel = await this.channelOf(ticket);
    await channel?.delete("CordPilot ticket deleted").catch(() => {});
    const guild = await this.client.guilds.fetch(ticket.guildId);
    await this.log(guild, config, t(config?.language ?? "ja", "logDeleted", { ticket: ticketLabel(ticket.number) }), "muted");
  }

  private async markGone(ticket: Ticket, guild: Guild, config: TicketsConfig | null) {
    await this.db.update(tickets).set({ status: "deleted", deleteAt: null }).where(eq(tickets.id, ticket.id));
    this.openChannels.delete(ticket.channelId);
    await this.log(guild, config, t(config?.language ?? "ja", "logChannelGone", { ticket: ticketLabel(ticket.number) }), "warning");
  }

  async transcriptFile(ticket: Ticket, channel: TicketChannel, guild: Guild, type: StoredTicketType | undefined) {
    const collected: Message[] = [];
    for (let before: string | undefined; collected.length < MAX_TRANSCRIPT_MESSAGES; ) {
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
      content: m.content,
      attachments: [...m.attachments.values()].map((a) => ({ name: a.name, url: a.url })),
      embeds: m.embeds.map((e) => ({ title: e.title ?? undefined, description: e.description ?? undefined })),
    }));
    const opener = await this.client.users.fetch(ticket.openerId).catch(() => null);
    const html = renderTranscript(
      {
        guild: guild.name,
        ticket: ticketLabel(ticket.number),
        type: type?.label ?? ticket.typeKey,
        opener: opener?.username ?? ticket.openerId,
        ...(this.caps.messageContent ? {} : { note: t("ja", "noContentIntent") }),
      },
      messages,
    );
    return new AttachmentBuilder(Buffer.from(html, "utf8"), { name: `transcript-${String(ticket.number).padStart(4, "0")}.html` });
  }

  async log(guild: Guild, config: TicketsConfig | null, text: string, tone: "brand" | "muted" | "warning", file?: AttachmentBuilder | null) {
    if (!config?.logChannelId) return;
    const channel = await guild.channels.fetch(config.logChannelId).catch(() => null);
    if (channel instanceof TextChannel)
      await channel.send({ embeds: [embed(tone, text).setTimestamp()], files: file ? [file] : [], allowedMentions: { parse: [] } }).catch(() => {});
  }

  noteActivity(message: Message) {
    if (message.author.bot || !this.openChannels.has(message.channelId)) return;
    const last = this.lastActivity.get(message.channelId) ?? 0;
    if (Date.now() - last < ACTIVITY_THROTTLE_MS) return;
    this.lastActivity.set(message.channelId, Date.now());
    void this.db.update(tickets).set({ lastActivityAt: new Date() }).where(eq(tickets.channelId, message.channelId)).catch(() => {});
  }

  async onMemberLeave(guildId: string, userId: string) {
    const config = await this.config(guildId);
    const lang = config?.language ?? "ja";
    const open = await this.db
      .select()
      .from(tickets)
      .where(and(eq(tickets.guildId, guildId), eq(tickets.openerId, userId), eq(tickets.status, "open")));
    for (const ticket of open)
      if (config?.types.find((x) => x.key === ticket.typeKey)?.closeOnLeave !== false) await this.close(ticket, null, t(lang, "reasonLeft"), config);
  }

  async onChannelGone(channelId: string) {
    const ticket = await this.byChannel(channelId);
    if (!ticket || ticket.status === "deleted") return;
    const guild = await this.client.guilds.fetch(ticket.guildId).catch(() => null);
    if (guild) await this.markGone(ticket, guild, await this.config(ticket.guildId));
  }

  async sweep() {
    const now = new Date();
    const due = await this.db
      .select()
      .from(tickets)
      .where(and(eq(tickets.status, "closed"), isNotNull(tickets.deleteAt), lt(tickets.deleteAt, now)));
    for (const ticket of due) if (this.client.guilds.cache.has(ticket.guildId)) await this.remove(ticket, await this.config(ticket.guildId));

    const open = await this.db.select().from(tickets).where(eq(tickets.status, "open"));
    for (const ticket of open) {
      if (!this.client.guilds.cache.has(ticket.guildId)) continue;
      const config = await this.config(ticket.guildId);
      const lang = config?.language ?? "ja";
      const type = config?.types.find((x) => x.key === ticket.typeKey);
      if (ticket.closeRequest && Date.parse(ticket.closeRequest.deadline) < now.getTime())
        await this.close(ticket, null, t(lang, "reasonNoResponse"), config);
      else if (type?.inactiveHours && now.getTime() - ticket.lastActivityAt.getTime() > type.inactiveHours * 3_600_000)
        await this.close(ticket, null, t(lang, "reasonInactive"), config);
    }
  }
}

function permissionName(flag: bigint) {
  return Object.entries(PermissionFlagsBits).find(([, v]) => v === flag)![0];
}
