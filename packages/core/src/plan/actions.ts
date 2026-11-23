import { ChannelType, PermissionFlagsBits } from "discord-api-types/v10";
import { z } from "zod";
import { checkImageUrl } from "../images";
import type { Snapshot } from "../snapshot";
import { normalizeChannelName } from "./channels";
import { PlanContext } from "./context";
import type { ApiBody, Plan, Step } from "./types";

const ChannelRef = z.string().describe("Channel name or ID");
const ImageUrl = z.string().describe("https image URL");
const Time = z.string().datetime({ offset: true }).describe("ISO 8601, e.g. 2026-12-01T20:00:00+09:00");

export const ServerActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("set_image"), target: z.enum(["icon", "banner", "splash"]), url: ImageUrl.nullable().describe("null = remove") }),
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
  z.object({
    action: z.literal("create_event"),
    name: z.string().min(1).max(100),
    description: z.string().max(1000).optional(),
    start: Time,
    end: Time.optional().describe("Required for external events"),
    channel: ChannelRef.optional().describe("Voice or stage channel; omit and set location for an external event"),
    location: z.string().max(100).optional(),
    image: ImageUrl.optional(),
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
  }),
  z.object({ action: z.literal("delete_event"), id: z.string().regex(/^\d{17,20}$/) }),
]);
export const ServerActionsSchema = z.array(ServerActionSchema).min(1).max(20);
export type ServerAction = z.infer<typeof ServerActionSchema>;

export interface ServerResources {
  invites: { code: string; channel: string }[];
  webhooks: { id: string; name: string }[];
  events: { id: string; name: string; status: number }[];
}

const IMAGE_FEATURE = { icon: undefined, banner: "BANNER", splash: "INVITE_SPLASH" } as const;
const STATUS = { active: 2, completed: 3, canceled: 4 } as const;

export function buildActionPlan(snap: Snapshot, resources: ServerResources, actions: ServerAction[]): Plan {
  const ctx = new PlanContext(snap);
  const steps: Step[] = [];
  const need = (flag: bigint, name: string) => ctx.requirePermission(flag, name);
  const image = (url: string | null | undefined) => {
    const problem = url ? checkImageUrl(url) : undefined;
    if (problem) ctx.error(problem);
  };
  const channel = (ref: string, types: number[], label: string) => {
    const byId = snap.channels.filter((c) => c.id === ref);
    const found = ctx.unique(
      (byId.length ? byId : snap.channels.filter((c) => c.name === normalizeChannelName(ref, c.type))).filter((c) => types.includes(c.type)),
      `${label}「${ref}」`,
    );
    if (found === undefined) ctx.error(`${label}「${ref}」が見つかりません`);
    return found ?? undefined;
  };
  const textual = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildVoice, ChannelType.GuildStageVoice];

  for (const a of actions) {
    switch (a.action) {
      case "set_image": {
        need(PermissionFlagsBits.ManageGuild, "サーバーの管理 (ManageGuild)");
        const feature = IMAGE_FEATURE[a.target];
        if (a.url && feature && !snap.guild.features.includes(feature))
          ctx.error(`${a.target === "banner" ? "バナー" : "招待の背景"}はサーバーブーストのレベルが足りないため設定できません`);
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
        const c = channel(a.channel, [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildVoice], "チャンネル");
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
      case "create_event": {
        need(PermissionFlagsBits.CreateEvents, "イベントを作成 (CreateEvents)");
        image(a.image);
        if (Date.parse(a.start) <= Date.now()) ctx.error(`イベント「${a.name}」の開始時刻が過去です`);
        if (a.end && Date.parse(a.end) <= Date.parse(a.start)) ctx.error(`イベント「${a.name}」の終了時刻が開始より前です`);
        const body: ApiBody = { name: a.name, description: a.description, scheduled_start_time: a.start, scheduled_end_time: a.end, privacy_level: 2 };
        if (a.channel) {
          const c = channel(a.channel, [ChannelType.GuildVoice, ChannelType.GuildStageVoice], "ボイスチャンネル");
          if (c) Object.assign(body, { channel_id: c.id, entity_type: c.type === ChannelType.GuildStageVoice ? 1 : 2 });
        } else if (a.location && a.end) Object.assign(body, { entity_type: 3, entity_metadata: { location: a.location } });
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
        };
        steps.push({ op: "update_event", eventId: e.id, name: e.name, body, ...(a.image !== undefined ? { image: a.image } : {}) });
        break;
      }
      case "delete_event": {
        need(PermissionFlagsBits.ManageEvents, "イベントの管理 (ManageEvents)");
        const e = resources.events.find((x) => x.id === a.id);
        if (!e) ctx.error(`イベント ${a.id} が見つかりません`);
        else steps.push({ op: "delete_event", eventId: e.id, name: e.name });
        break;
      }
    }
  }
  return { guildId: snap.guild.id, steps, issues: ctx.issues };
}
