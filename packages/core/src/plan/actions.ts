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
}

export interface MessageInfo {
  id: string;
  channelId: string;
  authorId: string;
  author: string;
  timestamp: string;
  content: string;
  pinned: boolean;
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
  const checks = new Map<bigint, string>();
  let destination: string | null | undefined;
  const need = (flag: bigint, name: string) => {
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
      `${label}「${ref}」`,
    );
    if (found === undefined) ctx.error(`${label}「${ref}」が見つかりません`);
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
      `スレッド「${ref}」`,
    );
    if (found === undefined) ctx.error(`スレッド「${ref}」が見つかりません（アクティブなスレッドのみ指定できます）`);
    destination = found?.parentId;
    return found ?? undefined;
  };
  const message = (channelId: string, id: string) => {
    const m = resources.messages.get(id);
    if (!m || m.channelId !== channelId) ctx.error(`メッセージ ${id} がこのチャンネルに見つかりません`);
    return m && m.channelId === channelId ? m : undefined;
  };
  const summary = (m: MessageInfo) =>
    `${m.author} ${m.timestamp.slice(0, 16).replace("T", " ")}: ${m.content ? m.content.slice(0, 60) : "（内容は取得できません）"}`;
  const messageBody = (
    a: { content?: string; embed?: { title?: string; description?: string; color?: string }; mentions?: boolean },
    label: string,
  ) => {
    if (!a.content && !a.embed) ctx.error(`${label}: content か embed が必要です`);
    if (a.embed) need(PermissionFlagsBits.EmbedLinks, "埋め込みリンク (EmbedLinks)");
    if (a.mentions && /@(everyone|here)|<@&\d+>/.test(a.content ?? ""))
      need(PermissionFlagsBits.MentionEveryone, "@everyone・@here・全てのロールにメンション");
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
    if (!destination || !canUseChannel(snap, destination, required)) ctx.error("対象チャンネルの権限が不足しています");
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
  };
}
type ActionContext = ReturnType<typeof actionContext>;
function planResource(context: ActionContext, a: ServerAction) {
  const { ctx, steps, resources, snap, need, channel, image, textual } = context;
  switch (a.action) {
    case "set_image": {
      need(PermissionFlagsBits.ManageGuild, "サーバーの管理 (ManageGuild)");
      const feature = IMAGE_FEATURE[a.target];
      if (a.url && feature && !snap.guild.features.includes(feature))
        ctx.error(
          `${a.target === "banner" ? "バナー" : "招待の背景"}はサーバーブーストのレベルが足りないため設定できません`,
        );
      image(a.url);
      steps.push({ op: "set_guild_image", field: a.target, url: a.url });
      break;
    }
    case "create_invite": {
      need(PermissionFlagsBits.CreateInstantInvite, "招待を作成 (CreateInstantInvite)");
      const c = channel(a.channel, textual, "チャンネル");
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
      need(PermissionFlagsBits.ManageGuild, "サーバーの管理 (ManageGuild)");
      const code = a.code.replace(/^https?:\/\/(discord\.gg|discord\.com\/invite)\//, "");
      if (!resources.invites.some((i) => i.code === code)) ctx.error(`招待「${code}」が見つかりません`);
      else steps.push({ op: "delete_invite", code });
      break;
    }
    case "create_webhook": {
      need(PermissionFlagsBits.ManageWebhooks, "ウェブフックの管理 (ManageWebhooks)");
      const c = channel(
        a.channel,
        [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildVoice],
        "チャンネル",
      );
      if (c) steps.push({ op: "create_webhook", channelId: c.id, channel: c.name, name: a.name });
      break;
    }
    case "delete_webhook": {
      need(PermissionFlagsBits.ManageWebhooks, "ウェブフックの管理 (ManageWebhooks)");
      const w = resources.webhooks.find((x) => x.id === a.id);
      if (!w) ctx.error(`ウェブフック ${a.id} が見つかりません`);
      else steps.push({ op: "delete_webhook", webhookId: w.id, name: w.name });
      break;
    }
    case "create_template":
      need(PermissionFlagsBits.ManageGuild, "サーバーの管理 (ManageGuild)");
      steps.push({ op: "create_template", name: a.name, body: { name: a.name, description: a.description } });
      break;
    case "sync_template":
    case "delete_template": {
      need(PermissionFlagsBits.ManageGuild, "サーバーの管理 (ManageGuild)");
      const code = a.code.replace(/^https?:\/\/discord\.new\//, "");
      const t = resources.templates.find((x) => x.code === code);
      if (!t) ctx.error(`テンプレート「${code}」が見つかりません`);
      else steps.push({ op: a.action, code, name: t.name });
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
      need(PermissionFlagsBits.CreateEvents, "イベントを作成 (CreateEvents)");
      image(a.image);
      if (Date.parse(a.start) <= Date.now()) ctx.error(`イベント「${a.name}」の開始時刻が過去です`);
      if (a.end && Date.parse(a.end) <= Date.parse(a.start))
        ctx.error(`イベント「${a.name}」の終了時刻が開始より前です`);
      const body: ApiBody = {
        name: a.name,
        description: a.description,
        scheduled_start_time: a.start,
        scheduled_end_time: a.end,
        privacy_level: 2,
        ...(a.repeat ? { recurrence_rule: recurrence(a.repeat, a.start) } : {}),
      };
      if (a.channel) {
        const c = channel(a.channel, [ChannelType.GuildVoice, ChannelType.GuildStageVoice], "ボイスチャンネル");
        if (c) Object.assign(body, { channel_id: c.id, entity_type: c.type === ChannelType.GuildStageVoice ? 1 : 2 });
      } else if (a.location && a.end)
        Object.assign(body, { entity_type: 3, entity_metadata: { location: a.location } });
      else ctx.error(`イベント「${a.name}」: channel か、location と end を指定してください`);
      steps.push({ op: "create_event", name: a.name, body, ...(a.image ? { image: a.image } : {}) });
      break;
    }
    case "update_event": {
      need(PermissionFlagsBits.ManageEvents, "イベントの管理 (ManageEvents)");
      image(a.image);
      const e = resources.events.find((x) => x.id === a.id);
      if (!e) {
        ctx.error(`イベント ${a.id} が見つかりません`);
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
      need(PermissionFlagsBits.ManageEvents, "イベントの管理 (ManageEvents)");
      const e = resources.events.find((x) => x.id === a.id);
      if (!e) ctx.error(`イベント ${a.id} が見つかりません`);
      else steps.push({ op: "delete_event", eventId: e.id, name: e.name });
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
      need(PermissionFlagsBits.ManageChannels, "チャンネルの管理 (ManageChannels)");
      need(PermissionFlagsBits.MuteMembers, "メンバーをミュート (MuteMembers)");
      need(PermissionFlagsBits.MoveMembers, "メンバーを移動 (MoveMembers)");
      const c = channel(a.channel, [ChannelType.GuildStageVoice], "ステージチャンネル");
      if (c && a.action === "start_stage")
        steps.push({ op: "start_stage", channelId: c.id, channel: c.name, topic: a.topic });
      if (c && a.action === "end_stage") steps.push({ op: "end_stage", channelId: c.id, channel: c.name });
      break;
    }
    case "create_thread": {
      const c = channel(
        a.channel,
        [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum],
        "チャンネル",
      );
      if (!c) break;
      const forum = c.type === ChannelType.GuildForum;
      need(
        a.private ? PermissionFlagsBits.CreatePrivateThreads : PermissionFlagsBits.CreatePublicThreads,
        "スレッドの作成",
      );
      if (forum || a.message)
        need(forum ? PermissionFlagsBits.SendMessages : PermissionFlagsBits.SendMessagesInThreads, "メッセージの送信");
      if (forum && !a.message) ctx.error(`フォーラムの投稿「${a.name}」には message（最初のメッセージ）が必要です`);
      if (forum && a.private) ctx.error("フォーラムでは非公開スレッドを作れません");
      const tags = (c.raw.available_tags as { id: string; name: string }[] | undefined) ?? [];
      const tagIds = a.tags.flatMap((name) => {
        const tag = tags.find((t) => t.name === name);
        if (!tag) ctx.error(`フォーラム「${c.name}」にタグ「${name}」はありません`);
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
      need(PermissionFlagsBits.ManageThreads, "スレッドの管理 (ManageThreads)");
      const t = thread(a.thread);
      if (!t) break;
      if (a.action === "delete_thread") steps.push({ op: "delete_thread", threadId: t.id, name: t.name });
      else
        steps.push({
          op: "update_thread",
          threadId: t.id,
          name: t.name,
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
      resources.threads.some((t) => t.id === a.channel)
        ? PermissionFlagsBits.SendMessagesInThreads
        : PermissionFlagsBits.SendMessages,
      "メッセージの送信",
    );
  switch (a.action) {
    case "send_message": {
      const c = target(a.channel, "送信先");
      if (c) steps.push({ op: "send_message", channelId: c.id, channel: c.name, body: messageBody(a, "メッセージ") });
      break;
    }
    case "edit_message": {
      const c = target(a.channel, "チャンネル");
      const m = c && message(c.id, a.messageId);
      if (m && m.authorId !== snap.bot.userId) ctx.error("Bot以外が投稿したメッセージは編集できません");
      if (c && m)
        steps.push({
          op: "edit_message",
          channelId: c.id,
          messageId: m.id,
          summary: summary(m),
          body: messageBody(a, "メッセージ"),
        });
      break;
    }
    case "delete_messages": {
      const c = target(a.channel, "チャンネル");
      if (!c) break;
      const found = a.messageIds.flatMap((id) => message(c.id, id) ?? []);
      if (snap.actor || found.some((m) => m.authorId !== snap.bot.userId))
        need(PermissionFlagsBits.ManageMessages, "メッセージの管理 (ManageMessages)");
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
      need(PermissionFlagsBits.PinMessages, "メッセージのピン留め (PinMessages)");
      const c = target(a.channel, "チャンネル");
      const m = c && message(c.id, a.messageId);
      if (!c || !m) break;
      if (m.pinned === (a.action === "pin_message"))
        ctx.warn(`メッセージ ${m.id} はすでに${m.pinned ? "ピン留めされています" : "ピン留めされていません"}`);
      else steps.push({ op: a.action, channelId: c.id, messageId: m.id, summary: summary(m) });
      break;
    }
  }
}
