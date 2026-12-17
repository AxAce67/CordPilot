import { t, type Key } from "../i18n";
import { canUseChannel } from "../effective";
import { ChannelType, PermissionFlagsBits } from "discord-api-types/v10";
import { z } from "zod";
import { checkMediaUrl } from "../media";
import type { Snapshot } from "../snapshot";
import { normalizeChannelName } from "./channels";
import { PlanContext } from "./context";
import type { ApiBody, Plan, Step } from "./types";

const ChannelRef = z.string().describe("Channel name or ID");
const ImageUrl = z.string().describe("https image URL");
const Time = z.string().datetime({ offset: true }).describe("ISO 8601, e.g. 2026-12-01T20:00:00+09:00");

const Repeat = z
  .enum(["daily", "weekly", "biweekly", "monthly"])
  .describe("From the start time; monthly keeps the week and weekday, e.g. every second Saturday");
const eventActions = [
  z.object({
    action: z.literal("create_event"),
    name: z.string().min(1).max(100),
    description: z.string().max(1000).optional(),
    start: Time,
    end: Time.optional().describe("Required for external events"),
    channel: ChannelRef.optional().describe("Voice or stage channel; omit and set location for an external event"),
    location: z.string().max(100).optional(),
    image: ImageUrl.optional(),
    repeat: Repeat.optional(),
  }),
  z.object({
    action: z.literal("update_event"),
    id: z.string().regex(/^\d{17,20}$/),
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(1000).optional(),
    start: Time.optional(),
    end: Time.optional(),
    status: z.enum(["active", "completed", "canceled"]).optional(),
    image: ImageUrl.nullable().optional(),
    repeat: Repeat.nullable().optional().describe("null = stop repeating"),
  }),
  z.object({ action: z.literal("delete_event"), id: z.string().regex(/^\d{17,20}$/) }),
] as const;
export const EventActionSchema = z.discriminatedUnion("action", eventActions);

const Uuid = z.uuid();
const Emoji = z.string().max(64).describe("A standard emoji or a custom emoji ID");
const funActions = [
  z.object({
    action: z.literal("create_giveaway"),
    channel: ChannelRef,
    prize: z.string().trim().min(1).max(200),
    description: z.string().trim().max(1000).optional(),
    winners: z.number().int().min(1).max(20).default(1),
    ends: Time,
    role: z.string().optional().describe("Role name or ID; only members with it can enter"),
    memberDays: z.number().int().min(0).max(365).default(0).describe("Minimum days since joining the server"),
  }),
  z.object({ action: z.literal("end_giveaway"), id: Uuid.describe("Draws the winners now") }),
  z.object({
    action: z.literal("reroll_giveaway"),
    id: Uuid,
    user: z
      .string()
      .regex(/^\d{17,20}$/)
      .describe("The winner to replace"),
  }),
  z.object({ action: z.literal("delete_giveaway"), id: Uuid.describe("Removes it without winners") }),
  z.object({
    action: z.literal("create_poll"),
    channel: ChannelRef,
    question: z.string().trim().min(1).max(300),
    answers: z
      .array(z.object({ text: z.string().trim().min(1).max(55), emoji: Emoji.optional() }))
      .min(2)
      .max(10),
    hours: z.number().int().min(1).max(768).default(24),
    multiple: z.boolean().default(false).describe("Let members choose several answers"),
  }),
  z.object({
    action: z.literal("end_poll"),
    channel: ChannelRef,
    messageId: z
      .string()
      .regex(/^\d{17,20}$/)
      .describe("Only the bot's own polls"),
  }),
] as const;
export const FunActionSchema = z.discriminatedUnion("action", funActions);

const ServerActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_image"),
    target: z.enum(["icon", "banner", "splash"]),
    url: ImageUrl.nullable().describe("null = remove"),
  }),
  z.object({
    action: z.literal("create_invite"),
    channel: ChannelRef,
    maxAgeHours: z.number().int().min(0).max(168).default(24).describe("0 = never expires"),
    maxUses: z.number().int().min(0).max(100).default(0).describe("0 = unlimited"),
    temporary: z.boolean().default(false).describe("Kick members who leave without a role"),
  }),
  z.object({ action: z.literal("delete_invite"), code: z.string() }),
  z.object({ action: z.literal("create_webhook"), channel: ChannelRef, name: z.string().min(1).max(80) }),
  z.object({ action: z.literal("delete_webhook"), id: z.string().regex(/^\d{17,20}$/) }),
  ...eventActions,
  ...funActions,
  z.object({
    action: z.literal("create_template"),
    name: z.string().min(1).max(100),
    description: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal("sync_template"),
    code: z.string().describe("Update the template to the current server state"),
  }),
  z.object({ action: z.literal("delete_template"), code: z.string() }),
  z.object({
    action: z.literal("start_stage"),
    channel: ChannelRef.describe("Stage channel"),
    topic: z.string().min(1).max(120),
  }),
  z.object({ action: z.literal("end_stage"), channel: ChannelRef.describe("Stage channel") }),
  z.object({
    action: z.literal("create_thread"),
    channel: ChannelRef.describe("Text, announcement or forum channel"),
    name: z.string().min(1).max(100),
    message: z.string().max(2000).optional().describe("First message (required for forum posts)"),
    private: z.boolean().default(false).describe("Text channels only"),
    tags: z.array(z.string()).default([]).describe("Forum tag names"),
  }),
  z.object({
    action: z.literal("update_thread"),
    thread: z.string().describe("Thread ID or name (active threads)"),
    name: z.string().min(1).max(100).optional(),
    archived: z.boolean().optional(),
    locked: z.boolean().optional(),
  }),
  z.object({ action: z.literal("delete_thread"), thread: z.string().describe("Thread ID or name (active threads)") }),
  z.object({
    action: z.literal("send_message"),
    channel: ChannelRef.describe("Channel name/ID or thread ID"),
    content: z.string().max(2000).optional(),
    mentions: z.boolean().default(false).describe("Let @everyone/@here/role/user mentions actually ping"),
    embed: z
      .object({
        title: z.string().max(256).optional(),
        description: z.string().max(4096).optional(),
        color: z
          .string()
          .regex(/^#?[0-9a-fA-F]{6}$/)
          .optional(),
      })
      .optional(),
  }),
  z.object({
    action: z.literal("edit_message"),
    channel: ChannelRef,
    messageId: z
      .string()
      .regex(/^\d{17,20}$/)
      .describe("Only the bot's own messages"),
    content: z.string().max(2000).optional(),
    embed: z
      .object({
        title: z.string().max(256).optional(),
        description: z.string().max(4096).optional(),
        color: z
          .string()
          .regex(/^#?[0-9a-fA-F]{6}$/)
          .optional(),
      })
      .optional(),
  }),
  z.object({
    action: z.literal("delete_messages"),
    channel: ChannelRef,
    messageIds: z
      .array(z.string().regex(/^\d{17,20}$/))
      .min(1)
      .max(100),
  }),
  z.object({ action: z.literal("pin_message"), channel: ChannelRef, messageId: z.string().regex(/^\d{17,20}$/) }),
  z.object({ action: z.literal("unpin_message"), channel: ChannelRef, messageId: z.string().regex(/^\d{17,20}$/) }),
]);
export const ServerActionsSchema = z.array(ServerActionSchema).min(1).max(20);
export type ServerAction = z.infer<typeof ServerActionSchema>;

export interface ServerResources {
  invites: { code: string; channel: string }[];
  webhooks: { id: string; name: string }[];
  events: { id: string; name: string; status: number; start: string }[];
  templates: { code: string; name: string }[];
  threads: { id: string; name: string; parentId: string | null }[];
  messages: Map<string, MessageInfo>;
  giveaways: { id: string; channel: string; prize: string; status: string; picked: { id: string; name: string }[] }[];
}

export interface MessageInfo {
  id: string;
  channelId: string;
  authorId: string;
  author: string;
  timestamp: string;
  content: string;
  pinned: boolean;
  poll?: { question: string; ended: boolean };
}

const FOURTEEN_DAYS_MS = 14 * 86_400_000;

const IMAGE_FEATURE = { icon: undefined, banner: "BANNER", splash: "INVITE_SPLASH" } as const;
const STATUS = { active: 2, completed: 3, canceled: 4 } as const;

export function buildActionPlan(snap: Snapshot, resources: ServerResources, actions: ServerAction[]): Plan {
  const ctx = new PlanContext(snap);
  const steps: Step[] = [];
  for (const action of actions) {
    const context = actionContext(ctx, steps, resources);
    planResource(context, action);
    context.verify();
  }
  return { guildId: snap.guild.id, steps, issues: ctx.issues };
}
function actionContext(ctx: PlanContext, steps: Step[], resources: ServerResources) {
  const { snap } = ctx;
  const checks = new Map<bigint, Key>();
  let destination: string | null | undefined;
  const need = (flag: bigint, name: Key) => {
    checks.set(flag, name);
  };
  const image = (url: string | null | undefined) => {
    const problem = url ? checkMediaUrl(url) : undefined;
    if (problem) ctx.error(problem);
  };
  const channel = (ref: string, types: number[], label: string) => {
    const byId = snap.channels.filter((c) => c.id === ref);
    const found = ctx.unique(
      (byId.length ? byId : snap.channels.filter((c) => c.name === normalizeChannelName(ref, c.type))).filter((c) =>
        types.includes(c.type),
      ),
      t('{label} "{ref}"', { label, ref }),
    );
    if (found === undefined) ctx.error(t('{label} "{ref}" was not found', { label, ref }));
    destination = found?.id;
    return found ?? undefined;
  };
  const textual = [
    ChannelType.GuildText,
    ChannelType.GuildAnnouncement,
    ChannelType.GuildForum,
    ChannelType.GuildVoice,
    ChannelType.GuildStageVoice,
  ];

  const target = (ref: string, label: string) => {
    const thread = resources.threads.find((t) => t.id === ref);
    if (thread) {
      destination = thread.parentId;
      return { id: thread.id, name: thread.name };
    }
    return channel(
      ref,
      [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.GuildStageVoice],
      label,
    );
  };
  const thread = (ref: string) => {
    const found = ctx.unique(
      resources.threads.filter((t) => t.id === ref || t.name === ref),
      t('Thread "{ref}"', { ref }),
    );
    if (found === undefined)
      ctx.error(t('The thread "{ref}" was not found (only active threads can be used)', { ref }));
    destination = found?.parentId;
    return found ?? undefined;
  };
  const message = (channelId: string, id: string) => {
    const m = resources.messages.get(id);
    if (!m || m.channelId !== channelId) ctx.error(t("The message {id} was not found in this channel", { id }));
    return m && m.channelId === channelId ? m : undefined;
  };
  const summary = (m: MessageInfo) =>
    `${m.author} ${m.timestamp.slice(0, 16).replace("T", " ")}: ${m.content ? m.content.slice(0, 60) : t("(content not available)")}`;
  const messageBody = (
    a: { content?: string; embed?: { title?: string; description?: string; color?: string }; mentions?: boolean },
    label: string,
  ) => {
    if (!a.content && !a.embed) ctx.error(t("{label}: content or embed is required", { label }));
    if (a.embed) need(PermissionFlagsBits.EmbedLinks, "Embed Links (EmbedLinks)");
    if (a.mentions && /@(everyone|here)|<@&\d+>/.test(a.content ?? ""))
      need(PermissionFlagsBits.MentionEveryone, "Mention @everyone, @here and all roles");
    return {
      ...(a.content !== undefined ? { content: a.content } : {}),
      ...(a.embed
        ? {
            embeds: [
              { ...a.embed, ...(a.embed.color ? { color: Number.parseInt(a.embed.color.replace("#", ""), 16) } : {}) },
            ],
          }
        : {}),
      allowed_mentions: { parse: a.mentions ? ["everyone", "roles", "users"] : [] },
    };
  };

  const verify = () => {
    if (destination === undefined) {
      for (const [flag, name] of checks) ctx.requirePermission(flag, name);
      return;
    }
    let required = 0n;
    for (const flag of checks.keys()) required |= flag;
    if (!destination || !canUseChannel(snap, destination, required))
      ctx.error(t("Permissions are missing in the channel"));
  };
  return {
    ctx,
    steps,
    resources,
    snap,
    need,
    verify,
    channel,
    image,
    textual,
    thread,
    target,
    message,
    messageBody,
    summary,
    within: (channelId: string) => {
      destination = channelId;
    },
  };
}
type ActionContext = ReturnType<typeof actionContext>;
function planResource(context: ActionContext, a: ServerAction) {
  const { ctx, steps, resources, snap, need, channel, image, textual } = context;
  switch (a.action) {
    case "set_image": {
      need(PermissionFlagsBits.ManageGuild, "Manage Server (ManageGuild)");
      const feature = IMAGE_FEATURE[a.target];
      if (a.url && feature && !snap.guild.features.includes(feature))
        ctx.error(
          t("{image} needs a higher server boost level", {
            image: a.target === "banner" ? t("Banner") : t("Invite background"),
          }),
        );
      image(a.url);
      steps.push({ op: "set_guild_image", field: a.target, url: a.url });
      break;
    }
    case "create_invite": {
      need(PermissionFlagsBits.CreateInstantInvite, "Create Invite (CreateInstantInvite)");
      const c = channel(a.channel, textual, t("Channel"));
      if (c)
        steps.push({
          op: "create_invite",
          channelId: c.id,
          channel: c.name,
          body: { max_age: a.maxAgeHours * 3600, max_uses: a.maxUses, temporary: a.temporary, unique: true },
        });
      break;
    }
    case "delete_invite": {
      need(PermissionFlagsBits.ManageGuild, "Manage Server (ManageGuild)");
      const code = a.code.replace(/^https?:\/\/(discord\.gg|discord\.com\/invite)\//, "");
      if (!resources.invites.some((i) => i.code === code)) ctx.error(t('The invite "{code}" was not found', { code }));
      else steps.push({ op: "delete_invite", code });
      break;
    }
    case "create_webhook": {
      need(PermissionFlagsBits.ManageWebhooks, "Manage Webhooks (ManageWebhooks)");
      const c = channel(
        a.channel,
        [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildVoice],
        t("Channel"),
      );
      if (c) steps.push({ op: "create_webhook", channelId: c.id, channel: c.name, name: a.name });
      break;
    }
    case "delete_webhook": {
      need(PermissionFlagsBits.ManageWebhooks, "Manage Webhooks (ManageWebhooks)");
      const w = resources.webhooks.find((x) => x.id === a.id);
      if (!w) ctx.error(t("The webhook {id} was not found", { id: a.id }));
      else steps.push({ op: "delete_webhook", webhookId: w.id, name: w.name });
      break;
    }
    case "create_template":
      need(PermissionFlagsBits.ManageGuild, "Manage Server (ManageGuild)");
      steps.push({ op: "create_template", name: a.name, body: { name: a.name, description: a.description } });
      break;
    case "sync_template":
    case "delete_template": {
      need(PermissionFlagsBits.ManageGuild, "Manage Server (ManageGuild)");
      const code = a.code.replace(/^https?:\/\/discord\.new\//, "");
      const template = resources.templates.find((x) => x.code === code);
      if (!template) ctx.error(t('The template "{code}" was not found', { code }));
      else steps.push({ op: a.action, code, name: template.name });
      break;
    }
    default:
      return planEvent(context, a);
  }
}

// Discord counts weekdays in UTC, from Monday = 0.
function recurrence(repeat: z.infer<typeof Repeat>, start: string) {
  const at = new Date(start);
  const day = (at.getUTCDay() + 6) % 7;
  const rule = { start: at.toISOString(), interval: repeat === "biweekly" ? 2 : 1 };
  if (repeat === "daily") return { ...rule, frequency: 3 };
  if (repeat === "monthly")
    return { ...rule, frequency: 1, by_n_weekday: [{ n: Math.ceil(at.getUTCDate() / 7), day }] };
  return { ...rule, frequency: 2, by_weekday: [day] };
}

function planEvent(context: ActionContext, a: ServerAction) {
  const { ctx, steps, resources, need, channel, image } = context;
  switch (a.action) {
    case "create_event": {
      need(PermissionFlagsBits.CreateEvents, "Create Events (CreateEvents)");
      image(a.image);
      if (Date.parse(a.start) <= Date.now()) ctx.error(t('The event "{name}" starts in the past', { name: a.name }));
      if (a.end && Date.parse(a.end) <= Date.parse(a.start))
        ctx.error(t('The event "{name}" ends before it starts', { name: a.name }));
      const body: ApiBody = {
        name: a.name,
        description: a.description,
        scheduled_start_time: a.start,
        scheduled_end_time: a.end,
        privacy_level: 2,
        ...(a.repeat ? { recurrence_rule: recurrence(a.repeat, a.start) } : {}),
      };
      if (a.channel) {
        const c = channel(a.channel, [ChannelType.GuildVoice, ChannelType.GuildStageVoice], t("Voice channel"));
        if (c) Object.assign(body, { channel_id: c.id, entity_type: c.type === ChannelType.GuildStageVoice ? 1 : 2 });
      } else if (a.location && a.end)
        Object.assign(body, { entity_type: 3, entity_metadata: { location: a.location } });
      else ctx.error(t('Event "{name}": set channel, or location and end', { name: a.name }));
      steps.push({ op: "create_event", name: a.name, body, ...(a.image ? { image: a.image } : {}) });
      break;
    }
    case "update_event": {
      need(PermissionFlagsBits.ManageEvents, "Manage Events (ManageEvents)");
      image(a.image);
      const e = resources.events.find((x) => x.id === a.id);
      if (!e) {
        ctx.error(t("The event {id} was not found", { id: a.id }));
        break;
      }
      const body: ApiBody = {
        ...(a.name !== undefined ? { name: a.name } : {}),
        ...(a.description !== undefined ? { description: a.description } : {}),
        ...(a.start !== undefined ? { scheduled_start_time: a.start } : {}),
        ...(a.end !== undefined ? { scheduled_end_time: a.end } : {}),
        ...(a.status !== undefined ? { status: STATUS[a.status] } : {}),
        ...(a.repeat !== undefined ? { recurrence_rule: a.repeat && recurrence(a.repeat, a.start ?? e.start) } : {}),
      };
      steps.push({
        op: "update_event",
        eventId: e.id,
        name: e.name,
        body,
        ...(a.image !== undefined ? { image: a.image } : {}),
      });
      break;
    }
    case "delete_event": {
      need(PermissionFlagsBits.ManageEvents, "Manage Events (ManageEvents)");
      const e = resources.events.find((x) => x.id === a.id);
      if (!e) ctx.error(t("The event {id} was not found", { id: a.id }));
      else steps.push({ op: "delete_event", eventId: e.id, name: e.name });
      break;
    }
    default:
      return planFun(context, a);
  }
}
const MAX_GIVEAWAY_DAYS = 90;
function planFun(context: ActionContext, a: ServerAction) {
  const { ctx, steps, resources, snap, need, channel, message, within } = context;
  const textual = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
  const post = () => need(PermissionFlagsBits.SendMessages, "Send Messages");
  switch (a.action) {
    case "create_giveaway": {
      post();
      need(PermissionFlagsBits.EmbedLinks, "Embed Links (EmbedLinks)");
      const c = channel(a.channel, textual, t("Channel"));
      const left = Date.parse(a.ends) - Date.now();
      if (left <= 0) ctx.error(t('The giveaway "{prize}" ends in the past', { prize: a.prize }));
      if (left > MAX_GIVEAWAY_DAYS * 86_400_000)
        ctx.error(t("A giveaway can last up to {days} days", { days: MAX_GIVEAWAY_DAYS }));
      const role = a.role
        ? ctx.unique(
            snap.roles.filter((r) => r.id !== snap.guild.id && (r.id === a.role || r.name === a.role)),
            t('The role "{role}"', { role: a.role }),
          )
        : undefined;
      if (a.role && role === undefined) ctx.error(t('The role "{role}" was not found', { role: a.role }));
      if (c)
        steps.push({
          op: "create_giveaway",
          channelId: c.id,
          channel: c.name,
          prize: a.prize,
          ...(a.description ? { description: a.description } : {}),
          winners: a.winners,
          ends: a.ends,
          ...(role ? { role: { id: role.id, name: role.name } } : {}),
          memberDays: a.memberDays,
        });
      break;
    }
    case "end_giveaway":
    case "reroll_giveaway":
    case "delete_giveaway": {
      const g = resources.giveaways.find((x) => x.id === a.id);
      if (!g) {
        ctx.error(t("The giveaway {id} was not found", { id: a.id }));
        break;
      }
      if (snap.channels.some((c) => c.id === g.channel)) {
        post();
        within(g.channel);
      } else need(PermissionFlagsBits.ManageGuild, "Manage Server (ManageGuild)");
      if (a.action === "end_giveaway" && g.status !== "open") ctx.error(t("This giveaway already ended"));
      if (a.action !== "reroll_giveaway") steps.push({ op: a.action, id: g.id, prize: g.prize });
      else {
        const winner = g.picked.find((w) => w.id === a.user);
        if (!winner) ctx.error(t("This member did not win the giveaway"));
        else steps.push({ op: a.action, id: g.id, prize: g.prize, user: winner.id, name: winner.name });
      }
      break;
    }
    case "create_poll": {
      post();
      need(PermissionFlagsBits.SendPolls, "Create Polls (SendPolls)");
      const c = channel(a.channel, textual, t("Channel"));
      const media = ({ text, emoji }: (typeof a.answers)[number]) => ({
        text,
        ...(emoji ? { emoji: /^\d+$/.test(emoji) ? { id: emoji } : { name: emoji } } : {}),
      });
      if (c)
        steps.push({
          op: "create_poll",
          channelId: c.id,
          channel: c.name,
          body: {
            question: { text: a.question },
            answers: a.answers.map((x) => ({ poll_media: media(x) })),
            duration: a.hours,
            allow_multiselect: a.multiple,
          },
        });
      break;
    }
    case "end_poll": {
      post();
      const c = channel(a.channel, textual, t("Channel"));
      const m = c && message(c.id, a.messageId);
      if (!c || !m) break;
      if (!m.poll || m.authorId !== snap.bot.userId) ctx.error(t("Only polls posted by the bot can be ended"));
      else if (m.poll.ended) ctx.error(t("This poll already ended"));
      else steps.push({ op: "end_poll", channelId: c.id, messageId: m.id, question: m.poll.question });
      break;
    }
    default:
      return planDiscussion(context, a);
  }
}
function planDiscussion(context: ActionContext, a: ServerAction) {
  const { ctx, steps, need, channel, thread } = context;
  switch (a.action) {
    case "start_stage":
    case "end_stage": {
      need(PermissionFlagsBits.ManageChannels, "Manage Channels (ManageChannels)");
      need(PermissionFlagsBits.MuteMembers, "Mute Members (MuteMembers)");
      need(PermissionFlagsBits.MoveMembers, "Move Members (MoveMembers)");
      const c = channel(a.channel, [ChannelType.GuildStageVoice], t("Stage channel"));
      if (c && a.action === "start_stage")
        steps.push({ op: "start_stage", channelId: c.id, channel: c.name, topic: a.topic });
      if (c && a.action === "end_stage") steps.push({ op: "end_stage", channelId: c.id, channel: c.name });
      break;
    }
    case "create_thread": {
      const c = channel(
        a.channel,
        [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum],
        t("Channel"),
      );
      if (!c) break;
      const forum = c.type === ChannelType.GuildForum;
      need(
        a.private ? PermissionFlagsBits.CreatePrivateThreads : PermissionFlagsBits.CreatePublicThreads,
        "Create Threads",
      );
      if (forum || a.message)
        need(forum ? PermissionFlagsBits.SendMessages : PermissionFlagsBits.SendMessagesInThreads, "Send Messages");
      if (forum && !a.message)
        ctx.error(t('The forum post "{name}" needs message (its first message)', { name: a.name }));
      if (forum && a.private) ctx.error(t("Forums can't have private threads"));
      const tags = (c.raw.available_tags as { id: string; name: string }[] | undefined) ?? [];
      const tagIds = a.tags.flatMap((name) => {
        const tag = tags.find((t) => t.name === name);
        if (!tag) ctx.error(t('The forum "{forum}" has no tag "{tag}"', { forum: c.name, tag: name }));
        return tag ? [tag.id] : [];
      });
      const body: ApiBody = forum
        ? { name: a.name, message: { content: a.message, allowed_mentions: { parse: [] } }, applied_tags: tagIds }
        : { name: a.name, type: a.private ? ChannelType.PrivateThread : ChannelType.PublicThread };
      steps.push({
        op: "create_thread",
        channelId: c.id,
        channel: c.name,
        name: a.name,
        body,
        ...(!forum && a.message ? { message: a.message } : {}),
      });
      break;
    }
    case "update_thread":
    case "delete_thread": {
      need(PermissionFlagsBits.ManageThreads, "Manage Threads (ManageThreads)");
      const found = thread(a.thread);
      if (!found) break;
      if (a.action === "delete_thread") steps.push({ op: "delete_thread", threadId: found.id, name: found.name });
      else
        steps.push({
          op: "update_thread",
          threadId: found.id,
          name: found.name,
          body: {
            ...(a.name !== undefined ? { name: a.name } : {}),
            ...(a.archived !== undefined ? { archived: a.archived } : {}),
            ...(a.locked !== undefined ? { locked: a.locked } : {}),
          },
        });
      break;
    }
    default:
      return planMessage(context, a);
  }
}
function planMessage(context: ActionContext, a: ServerAction) {
  const { ctx, steps, resources, snap, need, target, message, messageBody, summary } = context;
  if (a.action === "send_message" || a.action === "edit_message")
    need(
      resources.threads.some((found) => found.id === a.channel)
        ? PermissionFlagsBits.SendMessagesInThreads
        : PermissionFlagsBits.SendMessages,
      "Send Messages",
    );
  switch (a.action) {
    case "send_message": {
      const c = target(a.channel, t("Destination"));
      if (c) steps.push({ op: "send_message", channelId: c.id, channel: c.name, body: messageBody(a, t("Message")) });
      break;
    }
    case "edit_message": {
      const c = target(a.channel, t("Channel"));
      const m = c && message(c.id, a.messageId);
      if (m && m.authorId !== snap.bot.userId) ctx.error(t("Only messages posted by the bot can be edited"));
      if (c && m)
        steps.push({
          op: "edit_message",
          channelId: c.id,
          messageId: m.id,
          summary: summary(m),
          body: messageBody(a, t("Message")),
        });
      break;
    }
    case "delete_messages": {
      const c = target(a.channel, t("Channel"));
      if (!c) break;
      const found = a.messageIds.flatMap((id) => message(c.id, id) ?? []);
      if (snap.actor || found.some((m) => m.authorId !== snap.bot.userId))
        need(PermissionFlagsBits.ManageMessages, "Manage Messages (ManageMessages)");
      const bulk = found.length >= 2 && found.every((m) => Date.now() - Date.parse(m.timestamp) < FOURTEEN_DAYS_MS);
      if (found.length)
        steps.push({
          op: "delete_messages",
          channelId: c.id,
          channel: c.name,
          messageIds: found.map((m) => m.id),
          summaries: found.map(summary),
          bulk,
        });
      break;
    }
    case "pin_message":
    case "unpin_message": {
      need(PermissionFlagsBits.PinMessages, "Pin Messages (PinMessages)");
      const c = target(a.channel, t("Channel"));
      const m = c && message(c.id, a.messageId);
      if (!c || !m) break;
      if (m.pinned === (a.action === "pin_message"))
        ctx.warn(t(m.pinned ? "The message {id} is already pinned" : "The message {id} is not pinned", { id: m.id }));
      else steps.push({ op: a.action, channelId: c.id, messageId: m.id, summary: summary(m) });
      break;
    }
  }
}
