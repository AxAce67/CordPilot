import { MODULE_LABELS } from "./plan/describe";
import { ChannelType } from "discord-api-types/v10";
import { CHANNEL_ATTRS, currentValue } from "./channel-attrs";
import { GUILD_ATTRS, guildValue, SYSTEM_MESSAGE_BITS } from "./guild-attrs";
import { fromBits } from "./permissions";
import type { ApiBody, ChannelRef, OverwritePlan, ParentRef, Plan, RoleRef, Step } from "./plan";
import { isDangerous } from "./approval";
import { changedWindow } from "./plan/order";
import { currentOverwrites, overwritesEqual } from "./plan/overwrites";
import { CHANNEL_TYPE_TO_KIND, compareRoles, type AccessSnapshot, type SnapChannel, type SnapOverwrite, type Snapshot } from "./snapshot";
import type { ChannelSpec, GuildSpec, OverwriteSpec, ServerSpecInput } from "./spec";
import { PRESETS, TRIGGER_TYPES } from "./plan/automod";
import type { APIAutoModerationRule, APIAutoModerationRuleTriggerMetadata } from "discord-api-types/v10";

type AutoModSpecInput = NonNullable<ServerSpecInput["automod"]>[number];
import { stableStringify } from "./util";

const kindLabel = (type: number) =>
  type === ChannelType.GuildCategory ? "カテゴリ" : `#${CHANNEL_TYPE_TO_KIND[type] ?? type}`;
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const perms = (bits: string) => fromBits(bits).join(", ") || "なし";

const COMPACT_THRESHOLD = 30;
const COMPACT_OTHERS = 20;

export function formatPlan(plan: Plan, snap: Snapshot, opts: { compact?: boolean } = {}): string {
  const roleNames = new Map(snap.roles.map((r) => [r.id, r.name]));
  const channelNames = new Map(snap.channels.map((c) => [c.id, c.name]));
  for (const s of plan.steps) if (s.op === "create_channel") channelNames.set(`new:${s.ref}`, s.name);

  const roleName = (r: RoleRef) => (r.kind === "newRole" ? r.name : (roleNames.get(r.id) ?? r.id));
  const channelName = (c: ChannelRef) => channelNames.get(c.kind === "existing" ? c.id : `new:${c.ref}`) ?? "?";
  const parentName = (p: ParentRef) => (p === null ? "（カテゴリなし）" : channelName(p));

  const overwriteLines = (list: OverwritePlan[]) =>
    list.length === 0
      ? ["      （なし）"]
      : list.map((o) => {
          const who = o.target.kind === "member" ? `member:${o.target.id}` : roleName(o.target);
          const parts = [];
          if (o.allow !== "0") parts.push(`許可: ${perms(o.allow)}`);
          if (o.deny !== "0") parts.push(`拒否: ${perms(o.deny)}`);
          return `      ${who} → ${parts.join(" / ")}`;
        });

  const because = (reason?: string) => (reason ? [`      理由: ${reason}`] : []);

  const roleBodyLines = (body: ApiBody,old?:Snapshot["roles"][number]) => {
    const out: string[] = [];
    if (body.name !== undefined) out.push(`      名前: ${old?old.name+" → ":""}${body.name}`);
    if (body.color !== undefined) out.push(`      色: ${old?hex(old.color)+" → ":""}${hex(body.color as number)}`);
    if (body.hoist !== undefined) out.push(`      別表示: ${body.hoist}`);
    if (body.mentionable !== undefined) out.push(`      メンション可: ${body.mentionable}`);
    if (body.unicode_emoji !== undefined) out.push(`      アイコン: ${body.unicode_emoji ?? "なし"}`);
    if(body.permissions!==undefined){
      if(!old)out.push(`      権限: ${perms(body.permissions as string)}`)
      else {
        const before=BigInt(old.permissions),after=BigInt(String(body.permissions))
        if(after&~before)out.push("+ 権限 "+perms(String(after&~before)))
        if(before&~after)out.push("- 権限 "+perms(String(before&~after)))
      }
    }
    return out;
  };

  const channelBodyLines = (body: ApiBody,old?:SnapChannel) => {
    const out: string[] = [];
    if (body.name !== undefined) out.push(`      名前: ${old?old.name+" → ":""}${body.name}`);
    if (body.type !== undefined) out.push(`      種類: ${CHANNEL_TYPE_TO_KIND[body.type as number]}`);
    for (const attr of CHANNEL_ATTRS) {
      if (!(attr.api in body)) continue;
      const v = currentValue(attr, { [attr.api]: body[attr.api] });
      const shown = Array.isArray(v) ? v.map((t: { name: string }) => t.name).join(", ") || "なし" : v === null ? "なし" : String(v);
      const before=old?currentValue(attr,old.raw):undefined
      const prefix=before===undefined||Array.isArray(before)?"":String(before??"なし")+" → "
      out.push(`      ${attr.label}: ${prefix}${shown}`);
    }
    return out;
  };

  const line = (s: Step): string[] => {
    switch (s.op) {
      case "create_role":
        return [`+ ロール作成「${s.name}」`, ...roleBodyLines({ ...s.body, name: undefined })];
      case "update_role":
        return [`~ ロール変更「${s.name}」`, ...roleBodyLines(s.body,snap.roles.find(r=>r.id===s.roleId))];
      case "delete_role":
        return [`- ロール削除「${s.name}」`];
      case "reorder_roles": {
        const key = (r: RoleRef) => (r.kind === "role" ? r.id : `new:${r.name}`);
        const created = plan.steps.flatMap((x) => (x.op === "create_role" ? [`new:${x.name}`] : []));
        const current = snap.roles.filter((r) => r.id !== snap.guild.id).sort((a, b) => compareRoles(b, a)).map((r) => r.id);
        const [first, last] = changedWindow(s.order.map(key), [...current, ...created]) ?? [0, s.order.length - 1];
        return [`↕ ロールの並び順を変更（上から）: ${s.order.slice(first, last + 1).map(roleName).join(" > ")}`];
      }
      case "create_channel":
        return [
          `+ ${kindLabel(s.type)}作成「${s.name}」` + (s.type === ChannelType.GuildCategory ? "" : ` in ${parentName(s.parent)}`),
          ...channelBodyLines(s.body),
          ...(s.overwrites?.length ? ["    権限上書き:", ...overwriteLines(s.overwrites)] : []),
        ];
      case "update_channel":
        return [
          `~ ${kindLabel(s.type)}変更「${s.name}」`,
          ...(s.parent !== undefined ? [`      移動先: ${parentName(s.parent)}`] : []),
          ...channelBodyLines(s.body,snap.channels.find(c=>c.id===s.channelId)),
          ...(s.overwrites ? ["    権限上書き（置き換え）:", ...overwriteLines(s.overwrites)] : []),
        ];
      case "delete_channel":
        return [`- ${kindLabel(s.type)}削除「${s.name}」`];
      case "update_guild": {
        const out = ["~ サーバー設定の変更"];
        for (const attr of GUILD_ATTRS) {
          if (attr.api in s.body) out.push(`      ${attr.label}: ${guildValue(attr, s.body) ?? "なし"}`);
          if (attr.api in s.channels) out.push(`      ${attr.label}: ${s.channels[attr.api] ? channelName(s.channels[attr.api]!) : "なし"}`);
        }
        if ("system_channel_flags" in s.body) {
          const shown = systemMessages(Number(s.body.system_channel_flags));
          out.push(`      システムメッセージ: ${Object.entries(shown).map(([k, v]) => `${SYSTEM_MESSAGE_LABELS[k]}=${v ? "表示" : "非表示"}`).join(", ")}`);
        }
        if (Array.isArray(s.body.features)) {
          const next = s.body.features as string[];
          for (const [feature, label] of Object.entries(FEATURE_LABELS))
            if (next.includes(feature) !== snap.guild.features.includes(feature)) out.push(`      ${label}: ${next.includes(feature) ? "有効" : "無効"}`);
        }
        return out;
      }
      case "add_member_role":
        return [`+ ロール付与「${s.role}」→ ${s.user}`, ...because(s.reason)];
      case "remove_member_role":
        return [`- ロール解除「${s.role}」← ${s.user}`, ...because(s.reason)];
      case "update_member": {
        const b = s.body;
        return [
          `~ メンバー変更 ${s.user}`,
          ...("nick" in b ? [`      ニックネーム: ${b.nick ?? "（リセット）"}`] : []),
          ...(s.timeoutMinutes !== undefined ? [`      タイムアウト: ${s.timeoutMinutes === null ? "解除" : `${s.timeoutMinutes}分`}`] : []),
          ...("mute" in b ? [`      サーバーミュート: ${b.mute}`] : []),
          ...("deaf" in b ? [`      スピーカーミュート: ${b.deaf}`] : []),
          ...("channel_id" in b ? [`      ボイス: ${b.channel_id ? `「${channelNames.get(b.channel_id as string) ?? b.channel_id}」へ移動` : "切断"}`] : []),
          ...because(s.reason),
        ];
      }
      case "kick_member":
        return [`- キック ${s.user}`, ...because(s.reason)];
      case "ban_member":
        return [
          `- BAN ${s.user}` + (s.deleteMessageSeconds ? `（直近${s.deleteMessageSeconds / 3600}時間のメッセージを削除）` : ""),
          ...because(s.reason),
        ];
      case "unban_member":
        return [`+ BAN解除 ${s.user}`, ...because(s.reason)];
      case "prune_members":
        return [
          `- 非アクティブメンバーの整理: ${s.days}日以上活動のない${s.count}人をキック` +
            (s.roles.length ? `（ロール ${s.roles.map((r) => roleNames.get(r) ?? r).join(", ")} のみの人も対象）` : "（ロールなしの人のみ）"),
          ...because(s.reason),
        ];
      case "set_guild_image": {
        const label = { icon: "サーバーアイコン", banner: "バナー", splash: "招待の背景" }[s.field];
        return [s.url ? `~ ${label}を変更: ${s.url}` : `- ${label}を削除`];
      }
      case "create_invite": {
        const age = Number(s.body.max_age);
        const uses = Number(s.body.max_uses);
        return [
          `+ 招待リンク作成 #${s.channel}（期限: ${age ? `${age / 3600}時間` : "無期限"}、回数: ${uses || "無制限"}${s.body.temporary ? "、一時メンバー" : ""}）`,
        ];
      }
      case "delete_invite":
        return [`- 招待リンク削除 ${s.code}`];
      case "create_webhook":
        return [`+ ウェブフック作成「${s.name}」#${s.channel}`];
      case "delete_webhook":
        return [`- ウェブフック削除「${s.name}」`];
      case "create_event":
        return [
          `+ イベント作成「${s.name}」${s.body.scheduled_start_time}` + (s.body.scheduled_end_time ? ` 〜 ${s.body.scheduled_end_time}` : ""),
          ...(s.body.channel_id ? [`      場所: #${channelNames.get(s.body.channel_id as string) ?? s.body.channel_id}`] : []),
          ...(s.body.entity_metadata ? [`      場所: ${(s.body.entity_metadata as { location: string }).location}`] : []),
          ...(s.image ? [`      画像: ${s.image}`] : []),
        ];
      case "update_event":
        return [`~ イベント変更「${s.name}」`, ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`), ...(s.image !== undefined ? [`      画像: ${s.image ?? "削除"}`] : [])];
      case "delete_event":
        return [`- イベント削除「${s.name}」`];
      case "create_emoji":
        return [`+ 絵文字作成 :${s.name}:`, `      画像: ${s.image}`, ...(s.roles.length ? [`      使えるロール: ${s.roles.map(roleName).join(", ")}`] : [])];
      case "update_emoji":
        return [
          `~ 絵文字変更 :${s.name}:`,
          ...(s.body.name ? [`      名前: ${s.body.name}`] : []),
          ...(s.roles ? [`      使えるロール: ${s.roles.map(roleName).join(", ") || "全員"}`] : []),
        ];
      case "delete_emoji":
        return [`- 絵文字削除 :${s.name}:`];
      case "create_sticker":
        return [`+ スタンプ作成「${s.name}」（${s.tags}）`, `      画像: ${s.image}`];
      case "update_sticker":
        return [`~ スタンプ変更「${s.name}」`, ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`)];
      case "delete_sticker":
        return [`- スタンプ削除「${s.name}」`];
      case "create_automod":
      case "update_automod": {
        const meta = s.body.trigger_metadata as Record<string, unknown>;
        const describe = (a: (typeof s.actions)[number]) =>
          a.type === 1 ? `ブロック${a.metadata.custom_message ? `（${a.metadata.custom_message}）` : ""}` : a.type === 2 ? `#${a.channel ? channelName(a.channel) : "?"} に通知` : a.type === 3 ? `${a.metadata.duration_seconds}秒タイムアウト` : "操作をブロック";
        return [
          `${s.op === "create_automod" ? "+ AutoMod作成" : "~ AutoMod変更"}「${s.name}」${s.body.enabled === false ? "（無効）" : ""}`,
          ...Object.entries(meta).filter(([, v]) => (Array.isArray(v) ? v.length : v !== undefined && v !== false)).map(([k, v]) => `      ${k}: ${Array.isArray(v) ? v.join(", ") : v}`),
          `      対応: ${s.actions.map(describe).join(" / ")}`,
          ...(s.exemptRoles.length ? [`      除外ロール: ${s.exemptRoles.map(roleName).join(", ")}`] : []),
          ...(s.exemptChannels.length ? [`      除外チャンネル: ${s.exemptChannels.map(channelName).join(", ")}`] : []),
        ];
      }
      case "delete_automod":
        return [`- AutoMod削除「${s.name}」`];
      case "update_welcome_screen":
        return [
          `~ ウェルカム画面${s.enabled ? "" : "（無効）"}: ${s.description ?? ""}`,
          ...s.channels.map((c) => `      ${c.emoji ?? "・"} #${channelName(c.channel)} — ${c.description}`),
        ];
      case "update_onboarding":
        return [
          `~ オンボーディング（${s.enabled ? "有効" : "無効"}、${s.mode === 1 ? "詳細モード" : "標準モード"}）`,
          `      既定のチャンネル: ${s.defaultChannels.map(channelName).join(", ") || "なし"}`,
          ...s.prompts.flatMap((p) => [
            `      ? ${p.title}${p.required ? "（必須）" : ""}${p.singleSelect ? "（1つ選択）" : ""}`,
            ...p.options.map(
              (o) =>
                `        - ${o.emoji ?? ""}${o.title}` +
                (o.roles.length ? ` → ロール: ${o.roles.map(roleName).join(", ")}` : "") +
                (o.channels.length ? ` → チャンネル: ${o.channels.map(channelName).join(", ")}` : ""),
            ),
          ]),
        ];
      case "create_sound":
        return [`+ サウンド作成「${s.name}」${s.emoji ?? ""}（音量 ${s.volume}）`, `      音声: ${s.sound}`];
      case "update_sound":
        return [`~ サウンド変更「${s.name}」`, ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`)];
      case "delete_sound":
        return [`- サウンド削除「${s.name}」`];
      case "update_widget":
        return [
          "~ ウィジェット",
          ...(s.enabled !== undefined ? [`      有効: ${s.enabled}`] : []),
          ...(s.channel !== undefined ? [`      招待先: ${s.channel ? channelName(s.channel) : "なし"}`] : []),
        ];
      case "create_template":
        return [`+ テンプレート作成「${s.name}」`];
      case "sync_template":
        return [`~ テンプレートを現在のサーバーに同期「${s.name}」`];
      case "delete_template":
        return [`- テンプレート削除「${s.name}」`];
      case "start_stage":
        return [`+ ステージ開始 #${s.channel}: ${s.topic}`];
      case "end_stage":
        return [`- ステージ終了 #${s.channel}`];
      case "create_thread":
        return [`+ スレッド作成「${s.name}」in #${s.channel}`, ...(s.message || (s.body.message as { content?: string } | undefined)?.content ? [`      最初のメッセージ: ${s.message ?? (s.body.message as { content: string }).content}`] : [])];
      case "update_thread":
        return [`~ スレッド変更「${s.name}」`, ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`)];
      case "delete_thread":
        return [`- スレッド削除「${s.name}」`];
      case "send_message":
      case "edit_message": {
        const embed = (s.body.embeds as { title?: string; description?: string }[] | undefined)?.[0];
        return [
          (s.op === "send_message" ? `+ メッセージ送信 #${s.channel}` : `~ メッセージ編集 ${s.summary}`) +
            ((s.body.allowed_mentions as { parse: string[] }).parse.length ? "（メンション通知あり）" : ""),
          ...(s.body.content ? [`      ${String(s.body.content).slice(0, 450)}`] : []),
          ...(embed ? [`      [埋め込み] ${embed.title ?? ""} ${embed.description?.slice(0, 120) ?? ""}`] : []),
        ];
      }
      case "delete_messages":
        return [`- メッセージ削除 ${s.messageIds.length}件 in #${s.channel}`, ...s.summaries.map((x) => `      ${x}`)];
      case "pin_message":
        return [`+ ピン留め ${s.summary}`];
      case "unpin_message":
        return [`- ピン留め解除 ${s.summary}`];
      case "set_approval_mode":
        return [`~ 承認モードの変更: ${s.from} → ${s.mode}`];
      case "trap_notice":return ["投稿禁止の警告を投稿 #"+(channelNames.get(s.channelId)??s.channelId)]
      case "lockdown":return [(s.unlock?"ロック解除":"投稿制限 @everyone")+" #"+(channelNames.get(s.channelId)??s.channelId)]
      case "publish":return ["投稿 #"+(channelNames.get(s.channelId)??s.channelId),...s.summary.split("\n")];
      case "staff_case":{
        const e=s.entry
        if(e.action==="revoke")return ["記録を取り消し "+e.user+" / "+e.caseId+" · "+s.total+"点"]
        if(e.action==="note")return ["スタッフメモを追加 "+e.user]
        return ["警告 "+e.user+" +"+e.points+" → "+s.total+"点",e.reason,s.days?s.days+"日間":"無期限",...(s.dm?["本人へDM"]:[]),...(s.review?["BAN審査（自動BANなし）"]:[])]
      }
      case "review_member": return [`参加の確認 ${s.user}: ${s.approve ? "許可する" : "断る"}`];
      case "assign_ticket": return [`#${s.number} 担当: ${s.from ?? "未割当"} → ${s.to ?? "未割当"}`];
      case "post_panel":
        return [`+ パネルを投稿「${s.panelKey}」in #${channelNames.get(s.channelId) ?? s.channelId}`];
      case "update_panel":
        return [`~ パネルを更新「${s.panelKey}」in #${channelNames.get(s.channelId) ?? s.channelId}`];
      case "delete_panel_message":
        return [`- パネルを削除「${s.panelKey}」`];
      case "set_module_config":
        return [`~ ${MODULE_LABELS[s.module] ?? s.module}の設定を変更`, ...s.summary.map((x) => `      ${x}`)];
      case "reorder_channels":
        return s.groups.map((grp) => `↕ ${grp.label}の並び順: ${grp.channels.map(channelName).join(", ")}`);
    }
  };

  const out: string[] = [`サーバー: ${snap.guild.name} (${snap.guild.id})`, ""];
  if (plan.steps.length === 0) out.push("変更はありません。");
  else if (opts.compact && plan.steps.length > COMPACT_THRESHOLD) {
    const counts = new Map<string, number>();
    for (const s of plan.steps) counts.set(s.op, (counts.get(s.op) ?? 0) + 1);
    out.push(`変更 ${plan.steps.length}件（内訳: ${[...counts].map(([op, n]) => `${op} ${n}`).join("、")}）`);
    const dangerous = plan.steps.filter((s) => isDangerous(s, snap));
    if (dangerous.length) {
      out.push("", `危険な変更 ${dangerous.length}件（すべて表示）:`);
      for (const s of dangerous) out.push(...line(s));
    }
    const others = plan.steps.filter((s) => !isDangerous(s, snap));
    if (others.length) {
      out.push("", `その他 ${others.length}件${others.length > COMPACT_OTHERS ? `（先頭${COMPACT_OTHERS}件）` : ""}:`);
      for (const s of others.slice(0, COMPACT_OTHERS)) out.push(line(s)[0]!);
      if (others.length > COMPACT_OTHERS) out.push(`…ほか${others.length - COMPACT_OTHERS}件（全文は get_operation で確認できます）`);
    }
  } else {
    out.push(`変更 ${plan.steps.length}件:`);
    for (const s of plan.steps) out.push(...line(s));
  }
  if (plan.issues.length) {
    out.push("");
    for (const i of plan.issues) out.push(`${i.level === "error" ? "[エラー]" : "[注意]"} ${i.message}`);
  }
  return out.join("\n");
}

const SYSTEM_MESSAGE_LABELS: Record<string, string> = {
  join: "参加",
  boost: "ブースト",
  setupTips: "セットアップのヒント",
  joinReplies: "参加へのスタンプ返信",
};
const FEATURE_LABELS: Record<string, string> = { COMMUNITY: "コミュニティ", INVITES_DISABLED: "招待の一時停止" };

const systemMessages = (flags: number) =>
  Object.fromEntries(Object.entries(SYSTEM_MESSAGE_BITS).map(([k, bit]) => [k, (flags & bit) === 0])) as Record<
    keyof typeof SYSTEM_MESSAGE_BITS,
    boolean
  >;

function exportGuild(snap: Snapshot): GuildSpec {
  const community = snap.guild.features.includes("COMMUNITY");
  const spec: Record<string, unknown> = {};
  for (const attr of GUILD_ATTRS) {
    if (attr.communityOnly && !community) continue;
    const v = guildValue(attr, snap.guild.raw);
    if (v !== null) spec[attr.key] = v;
  }
  return {
    ...spec,
    systemMessages: systemMessages(Number(snap.guild.raw.system_channel_flags ?? 0)),
    community,
    invitesPaused: snap.guild.features.includes("INVITES_DISABLED"),
    widget: { enabled: snap.widget.enabled, channel: snap.widget.channelId },
  } as GuildSpec;
}

const invert = <T extends Record<string, number>>(m: T) => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<number, keyof T>;
const TRIGGER_NAMES = invert(TRIGGER_TYPES);
const PRESET_NAMES = invert(PRESETS);

function exportAutoMod(rule: APIAutoModerationRule): AutoModSpecInput {
  const md = rule.trigger_metadata as APIAutoModerationRuleTriggerMetadata & { mention_raid_protection_enabled?: boolean };
  const type = TRIGGER_NAMES[rule.trigger_type]!;
  const words = { keywords: md.keyword_filter ?? [], regex: md.regex_patterns ?? [], allow: md.allow_list ?? [] };
  const trigger =
    type === "keyword" || type === "member_profile"
      ? { type, ...words }
      : type === "preset"
        ? { type, presets: (md.presets ?? []).map((p) => PRESET_NAMES[p]!), allow: words.allow }
        : type === "mention_spam"
          ? { type, limit: md.mention_total_limit, raidProtection: md.mention_raid_protection_enabled ?? false }
          : { type };
  return {
    id: rule.id,
    name: rule.name,
    enabled: rule.enabled,
    trigger: trigger as AutoModSpecInput["trigger"],
    actions: rule.actions.map((a): AutoModSpecInput["actions"][number] => {
      const m = a.metadata ?? {};
      if (a.type === 1) return { type: "block", ...(m.custom_message ? { message: m.custom_message } : {}) };
      if (a.type === 2) return { type: "alert", channel: m.channel_id! };
      if (a.type === 3) return { type: "timeout", seconds: m.duration_seconds! };
      return { type: "block_interaction" };
    }),
    exemptRoles: rule.exempt_roles,
    exemptChannels: rule.exempt_channels,
  };
}

export function exportStructure(snap: AccessSnapshot & Pick<Snapshot, "automod">): Pick<ServerSpecInput, "roles" | "categories" | "channels" | "automod"> {
  const roleName = new Map(snap.roles.map((r) => [r.id, r.id === snap.guild.id ? "@everyone" : r.name]));
  const toOverwrites = (list: SnapOverwrite[]): OverwriteSpec[] =>
    list
      .filter((o) => (o.type === 1 || roleName.has(o.id)) && (o.allow !== "0" || o.deny !== "0"))
      .map((o) => ({
        target: o.type === 1 ? `member:${o.id}` : roleName.get(o.id)!,
        allow: fromBits(o.allow),
        deny: fromBits(o.deny),
      })).sort((a,b)=>a.target.localeCompare(b.target));
  const channels = [...snap.channels].sort((a, b) => a.position - b.position || (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  const byId = new Map(channels.map((c) => [c.id, c]));

  const toChannel = (c: SnapChannel): ChannelSpec[] => {
    const kind = CHANNEL_TYPE_TO_KIND[c.type];
    if (!kind) return [];
    const spec: Record<string, unknown> = { id: c.id, name: c.name, type: kind };
    for (const attr of CHANNEL_ATTRS) {
      if (!attr.types.includes(c.type)) continue;
      const v = currentValue(attr, c.raw);
      if (stableStringify(v) !== stableStringify(attr.empty)) spec[attr.key] = v;
    }
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    if (parent && overwritesEqual(currentOverwrites(parent), c)) spec.syncPermissions = true;
    else if (toOverwrites(c.overwrites).length) spec.overwrites = toOverwrites(c.overwrites);
    return [spec as ChannelSpec];
  };

  return {
    roles: snap.roles
      .filter((r) => r.id !== snap.guild.id && !r.managed)
      .sort((a, b) => compareRoles(b, a))
      .map((r) => ({
        id: r.id,
        name: r.name,
        ...(r.color ? { color: hex(r.color) } : {}),
        ...(r.hoist ? { hoist: true } : {}),
        ...(r.mentionable ? { mentionable: true } : {}),
        ...(r.unicodeEmoji ? { icon: r.unicodeEmoji } : {}),
        permissions: fromBits(r.permissions),
      })),
    categories: channels
      .filter((c) => c.type === ChannelType.GuildCategory)
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        ...(toOverwrites(cat.overwrites).length ? { overwrites: toOverwrites(cat.overwrites) } : {}),
        channels: channels.filter((c) => c.parentId === cat.id).flatMap(toChannel),
      })),
    channels: channels.filter((c) => c.parentId === null && c.type !== ChannelType.GuildCategory).flatMap(toChannel),
    automod: (snap.automod ?? []).map(exportAutoMod),
  };
}

export function exportSpec(snap: Snapshot): ServerSpecInput {
  return {
    guild: exportGuild(snap),
    ...exportStructure(snap),
    emojis: snap.emojis.filter((e) => !e.managed).map((e) => ({ id: e.id, name: e.name, ...(e.roles.length ? { roles: e.roles } : {}) })),
    stickers: snap.stickers.map((st) => ({ id: st.id, name: st.name, ...(st.description ? { description: st.description } : {}), emoji: st.tags })),
    soundboard: snap.sounds.map((x) => ({ id: x.id, name: x.name, volume: x.volume, emoji: x.emoji })),
    ...(snap.welcomeScreen
      ? {
          welcomeScreen: {
            enabled: snap.guild.features.includes("WELCOME_SCREEN_ENABLED"),
            description: snap.welcomeScreen.description,
            channels: snap.welcomeScreen.welcome_channels.map((c) => ({
              channel: c.channel_id,
              description: c.description,
              ...(c.emoji_name ? { emoji: c.emoji_name } : {}),
            })),
          },
        }
      : {}),
    ...(snap.onboarding
      ? {
          onboarding: {
            enabled: snap.onboarding.enabled,
            mode: snap.onboarding.mode === 1 ? "advanced" : "default",
            defaultChannels: snap.onboarding.default_channel_ids,
            prompts: snap.onboarding.prompts.map((p) => ({
              title: p.title,
              type: p.type === 1 ? "dropdown" : "multiple_choice",
              singleSelect: p.single_select,
              required: p.required,
              inOnboarding: p.in_onboarding,
              options: p.options.map((o) => ({
                title: o.title,
                ...(o.description ? { description: o.description } : {}),
                ...(o.emoji?.name ? { emoji: o.emoji.name } : {}),
                roles: o.role_ids,
                channels: o.channel_ids,
              })),
            })),
          },
        }
      : {}),
  };
}
