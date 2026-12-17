import { logActivity, pruneActivity, type Ctx } from "@cordpilot/core";
import { Events, AuditLogEvent, OverwriteType, type Client } from "discord.js";
import { shortTime } from "./ui";

const audit = new Map<number, string>([
  [AuditLogEvent.GuildUpdate, "server.update"],
  [AuditLogEvent.BotAdd, "server.bot_add"],
  [AuditLogEvent.WebhookCreate, "server.webhook_create"],
  [AuditLogEvent.MemberBanAdd, "moderation.ban"],
  [AuditLogEvent.MemberBanRemove, "moderation.unban"],
  [AuditLogEvent.MemberKick, "moderation.kick"],
]);
export function observe(client: Client, ctx: Ctx) {
  const send = (data: Parameters<typeof logActivity>[1]) =>
    void logActivity(ctx, data).catch(() => console.error("activity log failed"));
  const purge = () => void pruneActivity(ctx).catch(() => console.error("activity pruning failed"));
  purge();
  setInterval(purge, 3600000).unref();
  client.on(Events.MessageDelete, (m) => {
    if (!m.guildId || m.author?.bot) return;
    send({
      guildId: m.guildId,
      category: "message",
      event: "delete",
      userId: m.author?.id,
      roles: m.member ? [...m.member.roles.cache.keys()] : undefined,
      channelId: m.channelId,
      detail: m.id,
      shown: () => "",
      body: m.content ?? undefined,
    });
  });
  client.on(Events.MessageUpdate, (a, b) => {
    if (!b.guildId || b.author?.bot || a.content === b.content || !b.editedTimestamp) return;
    send({
      guildId: b.guildId,
      category: "message",
      event: "edit",
      userId: b.author?.id,
      roles: b.member ? [...b.member.roles.cache.keys()] : undefined,
      channelId: b.channelId,
      detail: b.id,
      shown: () => "",
      body: (a.content ?? "—") + "\n→ " + (b.content ?? "—"),
    });
  });
  for (const event of [Events.GuildMemberAdd, Events.GuildMemberRemove] as const)
    client.on(event, (m) =>
      send({
        guildId: m.guild.id,
        category: "member",
        event: event === Events.GuildMemberAdd ? "join" : "leave",
        userId: m.id,
        roles: [...m.roles.cache.keys()],
      }),
    );
  client.on(Events.GuildMemberUpdate, (a, b) => {
    const base = { guildId: b.guild.id, userId: b.id, roles: [...b.roles.cache.keys()] };
    if (a.nickname !== b.nickname)
      send({
        ...base,
        category: "member",
        event: "nickname",
        detail: (a.nickname ?? "—") + " → " + (b.nickname ?? "—"),
      });
    if (a.communicationDisabledUntilTimestamp !== b.communicationDisabledUntilTimestamp)
      send({
        ...base,
        category: "moderation",
        event: b.communicationDisabledUntilTimestamp ? "timeout" : "remove_timeout",
        detail: b.communicationDisabledUntil?.toISOString(),
        shown: () => (b.communicationDisabledUntil ? shortTime(b.communicationDisabledUntil) : ""),
      });
    for (const r of b.roles.cache.keys())
      if (!a.roles.cache.has(r))
        send({ ...base, category: "role", event: "grant", detail: r, shown: () => `<@&${r}>` });
    for (const r of a.roles.cache.keys())
      if (!b.roles.cache.has(r))
        send({ ...base, category: "role", event: "revoke", detail: r, shown: () => `<@&${r}>` });
  });
  client.on(Events.VoiceStateUpdate, (a, b) => {
    const base = {
      guildId: b.guild.id,
      userId: b.id,
      channelId: b.channelId ?? a.channelId ?? undefined,
      previousChannelId: a.channelId ?? undefined,
      roles: b.member ? [...b.member.roles.cache.keys()] : undefined,
      category: "voice" as const,
    };
    if (a.channelId !== b.channelId)
      send({
        ...base,
        event: !a.channelId ? "join" : !b.channelId ? "leave" : "move",
        detail: (a.channelId ?? "—") + " → " + (b.channelId ?? "—"),
        shown: () => (a.channelId && b.channelId ? `<#${a.channelId}> → <#${b.channelId}>` : ""),
      });
    if (a.mute !== b.mute && b.channelId) send({ ...base, event: b.mute ? "mute" : "unmute" });
  });
  client.on(Events.GuildRoleCreate, (r) =>
    send({
      guildId: r.guild.id,
      category: "role",
      event: "create",
      detail: r.name + " · " + r.id,
      shown: () => r.name,
    }),
  );
  client.on(Events.GuildRoleDelete, (r) =>
    send({
      guildId: r.guild.id,
      category: "role",
      event: "delete",
      detail: r.name + " · " + r.id,
      shown: () => r.name,
    }),
  );
  client.on(Events.ChannelCreate, (c) =>
    send({ guildId: c.guild.id, category: "channel", event: "create", channelId: c.id, detail: c.name }),
  );
  client.on(Events.ChannelDelete, (c) => {
    if (!c.isDMBased())
      send({ guildId: c.guild.id, category: "channel", event: "delete", channelId: c.id, detail: c.name });
  });
  client.on(Events.ChannelUpdate, (a, b) => {
    if (a.isDMBased() || b.isDMBased() || a.isThread() || b.isThread()) return;
    const changed = b.permissionOverwrites.cache.filter((r) => {
      const old = a.permissionOverwrites.cache.get(r.id);
      return old?.allow.bitfield !== r.allow.bitfield || old?.deny.bitfield !== r.deny.bitfield;
    });
    const removed = a.permissionOverwrites.cache.filter((r) => !b.permissionOverwrites.cache.has(r.id));
    if (changed.size || removed.size)
      send({
        guildId: b.guild.id,
        category: "channel",
        event: "permissions",
        channelId: b.id,
        detail: [...changed.keys(), ...removed.keys()].join(", "),
        shown: () =>
          [...changed.values(), ...removed.values()]
            .map((o) => (o.type === OverwriteType.Role ? `<@&${o.id}>` : `<@${o.id}>`))
            .join(" "),
      });
  });
  client.on(Events.GuildAuditLogEntryCreate, (entry, g) => {
    const name = audit.get(entry.action);
    if (!name) return;
    const category = name.startsWith("server.") ? "server" : "moderation";
    send({
      guildId: g.id,
      category,
      event: name.split(".")[1]!,
      actorId: entry.executorId ?? undefined,
      roles: entry.targetId ? g.members.cache.get(entry.targetId)?.roles.cache.map((r) => r.id) : undefined,
      userId:
        category === "moderation" || entry.action === AuditLogEvent.BotAdd ? (entry.targetId ?? undefined) : undefined,
      detail: entry.changes?.map((c) => c.key).join(", "),
    });
  });
}
