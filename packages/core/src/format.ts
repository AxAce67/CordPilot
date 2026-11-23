import { ChannelType } from "discord-api-types/v10";
import { CHANNEL_ATTRS, currentValue } from "./channel-attrs";
import { GUILD_ATTRS, guildValue, SYSTEM_MESSAGE_BITS } from "./guild-attrs";
import { fromBits } from "./permissions";
import type { ApiBody, ChannelRef, OverwritePlan, ParentRef, Plan, RoleRef, Step } from "./plan";
import { changedWindow } from "./plan/order";
import { currentOverwrites, overwritesEqual } from "./plan/overwrites";
import { CHANNEL_TYPE_TO_KIND, compareRoles, type SnapChannel, type SnapOverwrite, type Snapshot } from "./snapshot";
import type { ChannelSpec, GuildSpec, OverwriteSpec, ServerSpecInput } from "./spec";
import { stableStringify } from "./util";

const kindLabel = (type: number) =>
  type === ChannelType.GuildCategory ? "カテゴリ" : `#${CHANNEL_TYPE_TO_KIND[type] ?? type}`;
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const perms = (bits: string) => fromBits(bits).join(", ") || "なし";

export function formatPlan(plan: Plan, snap: Snapshot): string {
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

  const roleBodyLines = (body: ApiBody) => {
    const out: string[] = [];
    if (body.name !== undefined) out.push(`      名前: ${body.name}`);
    if (body.color !== undefined) out.push(`      色: ${hex(body.color as number)}`);
    if (body.hoist !== undefined) out.push(`      別表示: ${body.hoist}`);
    if (body.mentionable !== undefined) out.push(`      メンション可: ${body.mentionable}`);
    if (body.unicode_emoji !== undefined) out.push(`      アイコン: ${body.unicode_emoji ?? "なし"}`);
    if (body.permissions !== undefined) out.push(`      権限: ${perms(body.permissions as string)}`);
    return out;
  };

  const channelBodyLines = (body: ApiBody) => {
    const out: string[] = [];
    if (body.name !== undefined) out.push(`      名前: ${body.name}`);
    if (body.type !== undefined) out.push(`      種類: ${CHANNEL_TYPE_TO_KIND[body.type as number]}`);
    for (const attr of CHANNEL_ATTRS) {
      if (!(attr.api in body)) continue;
      const v = currentValue(attr, { [attr.api]: body[attr.api] });
      const shown = Array.isArray(v) ? v.map((t: { name: string }) => t.name).join(", ") || "なし" : v === null ? "なし" : String(v);
      out.push(`      ${attr.label}: ${shown}`);
    }
    return out;
  };

  const line = (s: Step): string[] => {
    switch (s.op) {
      case "create_role":
        return [`+ ロール作成「${s.name}」`, ...roleBodyLines({ ...s.body, name: undefined })];
      case "update_role":
        return [`~ ロール変更「${s.name}」`, ...roleBodyLines(s.body)];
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
          ...channelBodyLines(s.body),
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
      case "reorder_channels":
        return s.groups.map((grp) => `↕ ${grp.label}の並び順: ${grp.channels.map(channelName).join(", ")}`);
    }
  };

  const out: string[] = [`サーバー: ${snap.guild.name} (${snap.guild.id})`, ""];
  if (plan.steps.length === 0) out.push("変更はありません。");
  else {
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
  } as GuildSpec;
}

export function exportSpec(snap: Snapshot): ServerSpecInput {
  const roleName = new Map(snap.roles.map((r) => [r.id, r.id === snap.guild.id ? "@everyone" : r.name]));
  const toOverwrites = (list: SnapOverwrite[]): OverwriteSpec[] =>
    list
      .filter((o) => (o.type === 1 || roleName.has(o.id)) && (o.allow !== "0" || o.deny !== "0"))
      .map((o) => ({
        target: o.type === 1 ? `member:${o.id}` : roleName.get(o.id)!,
        allow: fromBits(o.allow),
        deny: fromBits(o.deny),
      }));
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
    guild: exportGuild(snap),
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
  };
}
