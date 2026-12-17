import {
  currentLang,
  logActivity,
  outcomeText,
  readPolicy,
  RULES,
  serverLang,
  t,
  withLang,
  type Ctx,
  type Lang,
  type Policy,
  type Rule,
} from "@cordpilot/core";
import { detections } from "@cordpilot/db";
import { eq } from "drizzle-orm";
import {
  AuditLogEvent,
  Events,
  PermissionFlagsBits as P,
  Routes,
  type Client,
  type Guild,
  type GuildMember,
  type Message,
} from "discord.js";
import { COLORS } from "../ui";
import { joinRules, messageRules, Windows } from "./detect";

const reason = "CordPilot security";
type Incident = {
  guild: Guild;
  id: string;
  user: string;
  channel?: string;
  rules: Rule[];
  member?: GuildMember;
  message?: Message;
  recent?: { channel?: string; id: string }[];
};
function excluded(v: Policy, m: GuildMember) {
  return m.id === m.client.user.id || v.users.includes(m.id) || v.roles.some((role) => m.roles.cache.has(role));
}
async function respond(ctx: Ctx, v: Policy, i: Incident, rule: Rule, lang: Lang) {
  const action = v[rule],
    m = i.member;
  if (action === "monitor" || action === "off" || !m) return "monitor";
  if (
    !m.user.bot &&
    (m.permissions.any([P.Administrator, P.ManageGuild, P.ModerateMembers]) || m.guild.ownerId === m.id)
  )
    return "protected";
  const results: string[] = [];
  const attempt = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      results.push(name);
    } catch {
      results.push(name + " failed");
    }
  };
  if (i.message) await attempt("delete", () => i.message!.delete());
  if (v.dm)
    await attempt("dm", () =>
      m.send({
        embeds: [
          {
            title: i.guild.name,
            color: COLORS.danger,
            description: withLang(lang, () =>
              [
                `**${t(RULES[rule])}**`,
                t("Action: {action}", { action: outcomeText(action, t) }),
                t("If this is a mistake, please contact the server staff."),
              ].join("\n"),
            ),
          },
        ],
      }),
    );
  if (action === "timeout" && (m.communicationDisabledUntilTimestamp ?? 0) < Date.now() + v.minutes * 60000)
    await attempt(action, () => m.timeout(v.minutes * 60000, reason));
  if (action === "kick") await attempt(action, () => m.kick(reason));
  if (action === "ban") await attempt(action, () => m.ban({ reason }));
  if (v.clean && rule === "honeypot") {
    for (const r of (i.recent ?? []).filter((r) => r.id !== i.id && r.channel).slice(-10)) {
      await attempt("clean", () => ctx.rest.delete(Routes.channelMessage(r.channel!, r.id), { reason }));
    }
  }
  return results.join(", ") || "already restricted";
}
async function record(ctx: Ctx, v: Policy, i: Incident) {
  if (!i.rules.length || v.users.includes(i.user) || (i.member && excluded(v, i.member))) return;
  const rank = ["off", "monitor", "delete", "timeout", "kick", "ban"];
  const rule = i.rules.reduce((a, b) => (rank.indexOf(v[b]) > rank.indexOf(v[a]) ? b : a));
  const [row] = await ctx.db
    .insert(detections)
    .values({
      guildId: i.guild.id,
      userId: i.user,
      id: i.id,
      channelId: i.channel,
      rule: i.rules.join(","),
      outcome: "pending",
    })
    .onConflictDoNothing()
    .returning();
  if (!row) return;
  const lang = await serverLang(ctx, i.guild.id).catch(currentLang);
  let outcome = await respond(ctx, v, i, rule, lang).catch(() => "failed");
  if (v.log) {
    const log = i.guild.channels.cache.get(v.log);
    try {
      if (!log?.isSendable()) throw Error();
      await log.send({
        embeds: [
          withLang(lang, () => ({
            title: i.rules.map((r) => t(RULES[r])).join(" / "),
            color: outcome === "monitor" ? COLORS.warning : COLORS.danger,
            description: t("Action: {action}", { action: outcomeText(outcome, t) }),
            fields: [
              { name: t("Member"), value: `<@${i.user}>`, inline: true },
              ...(i.channel ? [{ name: t("Channel"), value: `<#${i.channel}>`, inline: true }] : []),
            ],
            timestamp: new Date().toISOString(),
          })),
        ],
        allowedMentions: { parse: [] },
      });
    } catch {
      outcome += ", log failed";
    }
  }
  await logActivity(ctx, {
    guildId: i.guild.id,
    userId: i.user,
    channelId: i.channel,
    category: "security",
    event: row.rule,
    roles: i.member ? [...i.member.roles.cache.keys()] : undefined,
    detail: outcome,
    shown: () => outcomeText(outcome, t),
  }).catch(() => console.error("security log failed"));
  await ctx.db.update(detections).set({ outcome }).where(eq(detections.id, i.id));
}
async function message(ctx: Ctx, w: Windows, m: Message) {
  if (!m.inGuild() || m.author.bot || m.webhookId || m.system || !m.member) return;
  const v = await readPolicy(ctx, m.guildId);
  if (excluded(v, m.member)) return;
  const user = m.author.id,
    channel = m.channelId,
    id = m.id;
  const result = messageRules(v, w, {
    guild: m.guildId,
    user,
    channel,
    id,
    text: m.content,
    mentions: m.mentions.users.size + m.mentions.roles.size + (m.mentions.everyone ? v.mentionCount : 0),
    at: m.createdTimestamp,
  });
  await record(ctx, v, { ...result, user, channel, id, guild: m.guild, member: m.member, message: m });
}
async function join(ctx: Ctx, w: Windows, m: GuildMember) {
  const v = await readPolicy(ctx, m.guild.id);
  if (excluded(v, m)) return false;
  const at = m.joinedTimestamp ?? Date.now();
  const rules = joinRules(v, w, m.guild.id, m.id, m.user.bot, m.user.createdTimestamp, at);
  void record(ctx, v, {
    guild: m.guild,
    id: "join:" + m.guild.id + ":" + m.id + ":" + at,
    user: m.id,
    member: m,
    rules,
  }).catch(() => console.error("join detection failed"));
  return rules.includes("raid");
}
const destructive = new Set<number>([
  AuditLogEvent.ChannelDelete,
  AuditLogEvent.RoleDelete,
  AuditLogEvent.RoleUpdate,
  AuditLogEvent.ChannelOverwriteUpdate,
  AuditLogEvent.MemberBanAdd,
  AuditLogEvent.MemberKick,
]);
export function protect(client: Client, ctx: Ctx, onJoin?: (member: GuildMember, raid: boolean) => Promise<void>) {
  const w = new Windows();
  setInterval(() => w.sweep(Date.now()), 60000).unref();
  const failure = () => console.error("security event failed");
  client.on(Events.MessageCreate, (m) => void message(ctx, w, m).catch(failure));
  client.on(
    Events.GuildMemberAdd,
    (m) =>
      void join(ctx, w, m)
        .then((raid) => onJoin?.(m, raid))
        .catch(failure),
  );
  client.on(Events.GuildAuditLogEntryCreate, (entry, guild) => {
    const user = entry.executorId;
    if (!user || user === client.user?.id || !destructive.has(entry.action)) return;
    void readPolicy(ctx, guild.id)
      .then(async (v) => {
        if (v.nuke === "off" || v.users.includes(user)) return;
        if (w.add("a:" + guild.id + ":" + user, { at: entry.createdTimestamp, id: entry.id }, 30).length < v.changes)
          return;
        const member = await guild.members.fetch(user).catch(() => undefined);
        await record(ctx, v, { guild, user, id: "audit:" + entry.id, rules: ["nuke"], member });
      })
      .catch(failure);
  });
}
