import { buttonStyles, discordButtonStyle, surfaces, actions, type Template, type Surface } from "./templates";
import { ChannelType, PermissionFlagsBits } from "discord-api-types/v10";
import { z } from "zod";
import { checkMediaUrl } from "../media";
import { PlanContext } from "../plan/context";
import type { ApiBody, Plan, Step } from "../plan/types";
import type { Snapshot } from "../snapshot";
import { stableStringify } from "../util";

const Key = z
  .string()
  .regex(/^[a-z0-9_-]{1,32}$/)
  .describe("Short id like support, bug, report");
const Color = z.string().regex(/^#?[0-9a-fA-F]{6}$/);

const TemplateSchema = z
  .object({
    title: z.string().trim().min(1).max(256).optional(),
    description: z.string().trim().min(1).max(4000).optional(),
    color: Color.optional(),
    buttons: z
      .record(
        z.string(),
        z
          .object({
            label: z.string().trim().min(1).max(80).optional(),
            style: z.enum(buttonStyles).optional(),
          })
          .strict(),
      )
      .optional(),
  })
  .strict();
const Templates = z.partialRecord(z.enum(surfaces), TemplateSchema).superRefine((templates, ctx) => {
  for (const key of surfaces) {
    for (const [id, button] of Object.entries(templates[key]?.buttons ?? {})) {
      if (!(actions[key] as readonly string[]).includes(id) || (id === "link" && button.style))
        ctx.addIssue({ code: "custom", message: "Invalid button", path: [key, "buttons", id] });
    }
  }
});

const FormFieldSchema = z.object({
  label: z.string().min(1).max(45),
  style: z.enum(["short", "paragraph"]).default("short"),
  required: z.boolean().default(true),
  placeholder: z.string().max(100).optional(),
  maxLength: z.number().int().min(1).max(4000).optional(),
});

const TicketTypeSchema = z.object({
  key: Key,
  label: z.string().min(1).max(80),
  buttonStyle: z.enum(buttonStyles).optional(),
  emoji: z.string().optional().describe("Unicode emoji shown on the button"),
  description: z.string().max(100).optional(),
  mode: z.enum(["channel", "thread"]).default("channel"),
  category: z.string().optional().describe("Category name or ID for ticket channels (channel mode)"),
  parentChannel: z.string().optional().describe("Text channel name or ID that holds private threads (thread mode)"),
  staffRoles: z.array(z.string()).min(1).describe("Roles that handle these tickets (names or IDs)"),
  pingStaff: z.boolean().default(true),
  form: z.array(FormFieldSchema).max(5).default([]).describe("Questions asked in a modal before the ticket is created"),
  maxOpenPerUser: z.number().int().min(1).max(10).default(1),
  naming: z.enum(["number", "username"]).default("number").describe("ticket-0042 or ticket-username"),
  transcriptToOpener: z.boolean().default(true).describe("DM the transcript to the opener when closed"),
  inactiveHours: z.number().int().min(0).max(720).default(0).describe("Auto-close after this many idle hours, 0 = off"),
  closeOnLeave: z.boolean().default(true),
  deleteAfterHours: z
    .number()
    .int()
    .min(0)
    .max(720)
    .default(24)
    .describe("Delete closed tickets after this many hours, 0 = immediately"),
  closeRequestHours: z.number().int().min(1).max(168).default(24),
  welcomeMessage: z.string().max(1000).optional().describe("Shown at the top of new tickets"),
  rating: z.boolean().default(true).describe("Ask the opener for a 1-5 rating by DM when closed"),
});

const PanelSchema = z.object({
  key: Key,
  channel: z.string().describe("Channel name or ID to post the panel in"),
  title: z.string().min(1).max(256),
  description: z.string().max(4000).default(""),
  color: Color.optional(),
  style: z
    .enum(["buttons", "select"])
    .default("buttons")
    .describe("buttons (up to 5 types) or a select menu (up to 25)"),
  types: z.array(Key).min(1).max(25),
  image: z.string().optional().describe("https banner image URL"),
  showStats: z.boolean().default(false).describe("Show open tickets and average first reply time on the panel"),
});

export const TicketsConfigSchema = z.object({
  templates: Templates.optional(),
  enabled: z.boolean().default(true),
  language: z.enum(["ja", "en"]).optional().describe("Language of shared messages; defaults to the server locale"),
  logChannel: z.string().nullable().default(null).describe("Channel name or ID for ticket logs and transcripts"),
  types: z.array(TicketTypeSchema).min(1).max(25),
  panels: z.array(PanelSchema).max(10).default([]),
});
export type TicketsConfigInput = z.input<typeof TicketsConfigSchema>;

export interface StoredTicketType extends Omit<
  z.infer<typeof TicketTypeSchema>,
  "category" | "parentChannel" | "staffRoles"
> {
  categoryId: string | null;
  parentChannelId: string | null;
  staffRoleIds: string[];
}
interface StoredPanel extends Omit<z.infer<typeof PanelSchema>, "channel"> {
  channelId: string;
  messageId?: string;
  rendered?: string;
}
export interface TicketsConfig {
  templates?: Partial<Record<Surface, Template>>;
  enabled: boolean;
  language: "ja" | "en";
  logChannelId: string | null;
  types: StoredTicketType[];
  panels: StoredPanel[];
}

export const TICKET_MODULE = "tickets";

export function formatDuration(ms: number, lang: "ja" | "en"): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return lang === "ja" ? `${minutes}分` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24)
    return lang === "ja" ? `${hours}時間${rest ? `${rest}分` : ""}` : `${hours}h${rest ? ` ${rest}m` : ""}`;
  const days = Math.floor(hours / 24);
  return lang === "ja"
    ? `${days}日${hours % 24 ? `${hours % 24}時間` : ""}`
    : `${days}d${hours % 24 ? ` ${hours % 24}h` : ""}`;
}

interface PanelExtras {
  lang: "ja" | "en";
  iconUrl?: string | null;
  stats?: { open: number; avgFirstResponseMs: number | null };
}

export function panelMessage(panel: StoredPanel, types: StoredTicketType[], extras: PanelExtras): ApiBody {
  const list = panel.types.flatMap((k) => types.find((t) => t.key === k) ?? []);
  const ja = extras.lang === "ja";
  const emoji = (e?: string) => (e ? { emoji: { name: e } } : {});
  const action =
    panel.style === "select"
      ? {
          type: 1,
          components: [
            {
              type: 3,
              custom_id: `tk:select:${panel.key}`,
              placeholder: ja ? "お問い合わせの種類を選んでください" : "Choose a topic",
              options: list.map((t) => ({
                label: t.label,
                value: t.key,
                ...(t.description ? { description: t.description } : {}),
                ...emoji(t.emoji),
              })),
            },
          ],
        }
      : {
          type: 1,
          components: list.map((t) => ({
            type: 2,
            style: discordButtonStyle(t.buttonStyle ?? "primary"),
            label: t.label,
            custom_id: `tk:open:${panel.key}:${t.key}`,
            ...emoji(t.emoji),
          })),
        };
  const stats = extras.stats && [
    ja ? `対応中 ${extras.stats.open}件` : `${extras.stats.open} open`,
    ...(extras.stats.avgFirstResponseMs !== null
      ? [
          ja
            ? `平均の初回返信 ${formatDuration(extras.stats.avgFirstResponseMs, "ja")}`
            : `Avg first reply ${formatDuration(extras.stats.avgFirstResponseMs, "en")}`,
        ]
      : []),
  ];
  return {
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: panel.title,
        description: panel.description || undefined,
        color: parseInt(panel.color?.replace("#", "") ?? "1f8a5b", 16),
        ...(panel.image ? { image: { url: panel.image } } : {}),
        ...(extras.iconUrl ? { thumbnail: { url: extras.iconUrl } } : {}),
        ...(stats ? { footer: { text: stats.join(" ・ ") } } : {}),
      },
    ],
    components: [action],
  };
}

const guildIconUrl = (guildId: string, hash: unknown) =>
  typeof hash === "string" && hash
    ? `https://cdn.discordapp.com/icons/${guildId}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}?size=128`
    : null;

export function toTicketsInput(config: TicketsConfig): TicketsConfigInput {
  return {
    ...(config.templates ? { templates: config.templates } : {}),
    enabled: config.enabled,
    language: config.language,
    logChannel: config.logChannelId,
    types: config.types.map(({ categoryId, parentChannelId, staffRoleIds, ...t }) => ({
      ...t,
      ...(categoryId ? { category: categoryId } : {}),
      ...(parentChannelId ? { parentChannel: parentChannelId } : {}),
      staffRoles: staffRoleIds,
    })),
    panels: config.panels.map(({ channelId, messageId: _m, rendered: _r, ...p }) => ({ ...p, channel: channelId })),
  };
}

const TEXT = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

export function buildTicketsPlan(snap: Snapshot, rawInput: unknown, current: TicketsConfig | null): Plan {
  const ctx = new PlanContext(snap);
  const steps: Step[] = [];
  if (rawInput === null) {
    for (const p of current?.panels ?? [])
      if (p.messageId)
        steps.push({ op: "delete_panel_message", panelKey: p.key, channelId: p.channelId, messageId: p.messageId });
    if (current)
      steps.push({
        op: "set_module_config",
        module: TICKET_MODULE,
        config: null,
        summary: ["チケット機能の設定を削除"],
      });
    return { guildId: snap.guild.id, steps, issues: ctx.issues };
  }
  const input = TicketsConfigSchema.parse(rawInput);

  const channel = (ref: string, types: number[], label: string) => {
    const c =
      snap.channels.find((x) => x.id === ref) ?? snap.channels.find((x) => x.name === ref && types.includes(x.type));
    if (!c || !types.includes(c.type)) ctx.error(`${label}「${ref}」が見つかりません`);
    return c && types.includes(c.type) ? c.id : null;
  };
  const role = (ref: string, label: string) => {
    const r = snap.roles.find((x) => x.id === ref || x.name === ref);
    if (!r || r.id === snap.guild.id) ctx.error(`${label}: ロール「${ref}」が見つかりません`);
    return r && r.id !== snap.guild.id ? r.id : null;
  };

  const keys = new Set<string>();
  const types: StoredTicketType[] = input.types.map(({ category, parentChannel, staffRoles, ...t }) => {
    const label = `チケットの種類「${t.label}」`;
    if (keys.has(t.key)) ctx.error(`${label}: key「${t.key}」が重複しています`);
    keys.add(t.key);
    if (t.mode === "channel" && !category) ctx.error(`${label}: チャンネル方式では category が必要です`);
    if (t.mode === "thread" && !parentChannel) ctx.error(`${label}: スレッド方式では parentChannel が必要です`);
    return {
      ...t,
      categoryId:
        t.mode === "channel" && category ? channel(category, [ChannelType.GuildCategory], `${label}のカテゴリ`) : null,
      parentChannelId:
        t.mode === "thread" && parentChannel
          ? channel(parentChannel, [ChannelType.GuildText], `${label}の親チャンネル`)
          : null,
      staffRoleIds: staffRoles.flatMap((r) => role(r, label) ?? []),
    };
  });

  const panelKeys = new Set<string>();
  const panels: StoredPanel[] = input.panels.map(({ channel: ref, ...p }) => {
    const label = `パネル「${p.title}」`;
    if (panelKeys.has(p.key)) ctx.error(`${label}: key「${p.key}」が重複しています`);
    panelKeys.add(p.key);
    for (const k of p.types) if (!keys.has(k)) ctx.error(`${label}: 種類「${k}」が定義されていません`);
    if (p.style === "buttons" && p.types.length > 5)
      ctx.error(`${label}: ボタンは5個までです。style を select にしてください`);
    const imageProblem = p.image ? checkMediaUrl(p.image) : undefined;
    if (imageProblem) ctx.error(`${label}: ${imageProblem}`);
    return { ...p, channelId: channel(ref, TEXT, `${label}のチャンネル`) ?? "" };
  });

  const config: TicketsConfig = {
    ...(input.templates ? { templates: input.templates } : {}),
    enabled: input.enabled,
    language: input.language ?? (String(snap.guild.raw.preferred_locale ?? "").startsWith("ja") ? "ja" : "en"),
    logChannelId: input.logChannel === null ? null : channel(input.logChannel, TEXT, "ログチャンネル"),
    types,
    panels,
  };
  if (!config.logChannelId) ctx.warn("ログチャンネルがないため、作成・クローズの記録と会話記録はログに残りません");

  for (const panel of panels) {
    const body = panelMessage(panel, types, {
      lang: config.language,
      iconUrl: guildIconUrl(snap.guild.id, snap.guild.raw.icon),
    });
    panel.rendered = stableStringify(body);
    const prev = current?.panels.find((p) => p.key === panel.key);
    if (prev?.messageId && prev.channelId === panel.channelId && prev.rendered) {
      panel.messageId = prev.messageId;
      if (prev.rendered !== panel.rendered)
        steps.push({
          op: "update_panel",
          panelKey: panel.key,
          channelId: panel.channelId,
          messageId: prev.messageId,
          body,
        });
    } else {
      steps.push({ op: "post_panel", panelKey: panel.key, channelId: panel.channelId, body });
      if (prev?.messageId)
        steps.push({
          op: "delete_panel_message",
          panelKey: prev.key,
          channelId: prev.channelId,
          messageId: prev.messageId,
        });
    }
  }
  for (const prev of current?.panels ?? [])
    if (prev.messageId && !panels.some((p) => p.key === prev.key))
      steps.push({
        op: "delete_panel_message",
        panelKey: prev.key,
        channelId: prev.channelId,
        messageId: prev.messageId,
      });

  const needs: [bigint, string][] = [
    [PermissionFlagsBits.ViewChannel, "チャンネルを見る"],
    [PermissionFlagsBits.SendMessages, "メッセージの送信"],
    [PermissionFlagsBits.EmbedLinks, "埋め込みリンク"],
    [PermissionFlagsBits.AttachFiles, "ファイルを添付"],
    [PermissionFlagsBits.ReadMessageHistory, "メッセージ履歴を読む"],
  ];
  if (types.some((t) => t.mode === "channel"))
    needs.push(
      [PermissionFlagsBits.ManageChannels, "チャンネルの管理"],
      [PermissionFlagsBits.ManageRoles, "ロールの管理"],
    );
  if (types.some((t) => t.mode === "thread"))
    needs.push(
      [PermissionFlagsBits.CreatePrivateThreads, "プライベートスレッドの作成"],
      [PermissionFlagsBits.ManageThreads, "スレッドの管理"],
    );
  for (const [flag, name] of needs) ctx.requirePermission(flag, name);

  if (stableStringify(config) !== stableStringify(current) || steps.length)
    steps.push({ op: "set_module_config", module: TICKET_MODULE, config, summary: summarizeTickets(config, snap) });
  return { guildId: snap.guild.id, steps, issues: ctx.issues };
}

function summarizeTickets(config: TicketsConfig, snap: Snapshot): string[] {
  const name = (id: string | null) => (id ? (snap.channels.find((c) => c.id === id)?.name ?? id) : "なし");
  const role = (id: string) => snap.roles.find((r) => r.id === id)?.name ?? id;
  return [
    `${config.enabled ? "有効" : "無効"}、言語 ${config.language}、ログ #${name(config.logChannelId)}`,
    ...config.types.map(
      (t) =>
        `種類「${t.label}」(${t.key}): ${t.mode === "channel" ? `カテゴリ ${name(t.categoryId)}` : `スレッド in #${name(t.parentChannelId)}`}、` +
        `担当 ${t.staffRoleIds.map(role).join(", ")}、フォーム${t.form.length}問、1人${t.maxOpenPerUser}件まで` +
        (t.inactiveHours ? `、${t.inactiveHours}時間無活動でクローズ` : "") +
        (t.transcriptToOpener ? "" : "、会話記録のDMなし"),
    ),
    ...Object.entries(config.templates ?? {}).map(([key, value]) => `テンプレート ${key}: ${stableStringify(value)}`),
    ...config.panels.map((p) => `パネル「${p.title}」 #${name(p.channelId)}: ${p.types.join(", ")}`),
  ];
}
