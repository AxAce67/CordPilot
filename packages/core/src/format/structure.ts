import { ChannelType } from "discord-api-types/v10";
import { GUILD_ATTRS, guildValue, systemMessages } from "../guild-attrs";
import { changedWindow } from "../plan/order";
import type { RoleRef } from "../plan";
import { compareRoles } from "../snapshot";
import type { Step } from "../plan";
import { FEATURE_LABELS, SYSTEM_MESSAGE_LABELS, kindLabel, type Formatters, type Namer } from "./context";

const automodLines = ({ roleName, channelName }: Namer, s: Step & { op: "create_automod" | "update_automod" }) => {
  const meta = s.body.trigger_metadata as Record<string, unknown>;
  const describe = (a: (typeof s.actions)[number]) =>
    a.type === 1
      ? `ブロック${a.metadata.custom_message ? `（${a.metadata.custom_message}）` : ""}`
      : a.type === 2
        ? `#${a.channel ? channelName(a.channel) : "?"} に通知`
        : a.type === 3
          ? `${a.metadata.duration_seconds}秒タイムアウト`
          : "操作をブロック";
  return [
    `${s.op === "create_automod" ? "+ AutoMod作成" : "~ AutoMod変更"}「${s.name}」${s.body.enabled === false ? "（無効）" : ""}`,
    ...Object.entries(meta)
      .filter(([, v]) => (Array.isArray(v) ? v.length : v !== undefined && v !== false))
      .map(([k, v]) => `      ${k}: ${Array.isArray(v) ? v.join(", ") : v}`),
    `      対応: ${s.actions.map(describe).join(" / ")}`,
    ...(s.exemptRoles.length ? [`      除外ロール: ${s.exemptRoles.map(roleName).join(", ")}`] : []),
    ...(s.exemptChannels.length ? [`      除外チャンネル: ${s.exemptChannels.map(channelName).join(", ")}`] : []),
  ];
};

export const structureLines: Formatters<
  | "create_role"
  | "update_role"
  | "delete_role"
  | "reorder_roles"
  | "create_channel"
  | "update_channel"
  | "delete_channel"
  | "reorder_channels"
  | "update_guild"
  | "set_guild_image"
  | "create_emoji"
  | "update_emoji"
  | "delete_emoji"
  | "create_sticker"
  | "update_sticker"
  | "delete_sticker"
  | "create_sound"
  | "update_sound"
  | "delete_sound"
  | "create_automod"
  | "update_automod"
  | "delete_automod"
  | "update_welcome_screen"
  | "update_onboarding"
  | "update_widget"
> = {
  create_role: ({ roleBodyLines }, s) => [
    `+ ロール作成「${s.name}」`,
    ...roleBodyLines({ ...s.body, name: undefined }),
  ],
  update_role: ({ snap, roleBodyLines }, s) => [
    `~ ロール変更「${s.name}」`,
    ...roleBodyLines(
      s.body,
      snap.roles.find((r) => r.id === s.roleId),
    ),
  ],
  delete_role: (_, s) => [`- ロール削除「${s.name}」`],
  reorder_roles: ({ plan, snap, roleName }, s) => {
    const key = (r: RoleRef) => (r.kind === "role" ? r.id : `new:${r.name}`);
    const created = plan.steps.flatMap((x) => (x.op === "create_role" ? [`new:${x.name}`] : []));
    const current = snap.roles
      .filter((r) => r.id !== snap.guild.id)
      .sort((a, b) => compareRoles(b, a))
      .map((r) => r.id);
    const [first, last] = changedWindow(s.order.map(key), [...current, ...created]) ?? [0, s.order.length - 1];
    return [
      `↕ ロールの並び順を変更（上から）: ${s.order
        .slice(first, last + 1)
        .map(roleName)
        .join(" > ")}`,
    ];
  },
  create_channel: ({ parentName, overwriteLines, channelBodyLines }, s) => [
    `+ ${kindLabel(s.type)}作成「${s.name}」` +
      (s.type === ChannelType.GuildCategory ? "" : ` in ${parentName(s.parent)}`),
    ...channelBodyLines(s.body),
    ...(s.overwrites?.length ? ["    権限上書き:", ...overwriteLines(s.overwrites)] : []),
  ],
  update_channel: ({ snap, parentName, overwriteLines, channelBodyLines }, s) => [
    `~ ${kindLabel(s.type)}変更「${s.name}」`,
    ...(s.parent !== undefined ? [`      移動先: ${parentName(s.parent)}`] : []),
    ...channelBodyLines(
      s.body,
      snap.channels.find((c) => c.id === s.channelId),
    ),
    ...(s.overwrites ? ["    権限上書き（置き換え）:", ...overwriteLines(s.overwrites)] : []),
  ],
  delete_channel: (_, s) => [`- ${kindLabel(s.type)}削除「${s.name}」`],
  reorder_channels: ({ channelName }, s) =>
    s.groups.map((grp) => `↕ ${grp.label}の並び順: ${grp.channels.map(channelName).join(", ")}`),
  update_guild: ({ snap, channelName }, s) => {
    const out = ["~ サーバー設定の変更"];
    for (const attr of GUILD_ATTRS) {
      if (attr.api in s.body) out.push(`      ${attr.label}: ${guildValue(attr, s.body) ?? "なし"}`);
      if (attr.api in s.channels)
        out.push(`      ${attr.label}: ${s.channels[attr.api] ? channelName(s.channels[attr.api]!) : "なし"}`);
    }
    if ("system_channel_flags" in s.body) {
      const shown = systemMessages(Number(s.body.system_channel_flags));
      out.push(
        `      システムメッセージ: ${Object.entries(shown)
          .map(([k, v]) => `${SYSTEM_MESSAGE_LABELS[k]}=${v ? "表示" : "非表示"}`)
          .join(", ")}`,
      );
    }
    if (Array.isArray(s.body.features)) {
      const next = s.body.features as string[];
      for (const [feature, label] of Object.entries(FEATURE_LABELS))
        if (next.includes(feature) !== snap.guild.features.includes(feature))
          out.push(`      ${label}: ${next.includes(feature) ? "有効" : "無効"}`);
    }
    return out;
  },
  set_guild_image: (_, s) => {
    const label = { icon: "サーバーアイコン", banner: "バナー", splash: "招待の背景" }[s.field];
    return [s.url ? `~ ${label}を変更: ${s.url}` : `- ${label}を削除`];
  },
  create_emoji: ({ roleName }, s) => [
    `+ 絵文字作成 :${s.name}:`,
    `      画像: ${s.image}`,
    ...(s.roles.length ? [`      使えるロール: ${s.roles.map(roleName).join(", ")}`] : []),
  ],
  update_emoji: ({ roleName }, s) => [
    `~ 絵文字変更 :${s.name}:`,
    ...(s.body.name ? [`      名前: ${s.body.name}`] : []),
    ...(s.roles ? [`      使えるロール: ${s.roles.map(roleName).join(", ") || "全員"}`] : []),
  ],
  delete_emoji: (_, s) => [`- 絵文字削除 :${s.name}:`],
  create_sticker: (_, s) => [`+ スタンプ作成「${s.name}」（${s.tags}）`, `      画像: ${s.image}`],
  update_sticker: (_, s) => [
    `~ スタンプ変更「${s.name}」`,
    ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`),
  ],
  delete_sticker: (_, s) => [`- スタンプ削除「${s.name}」`],
  create_sound: (_, s) => [`+ サウンド作成「${s.name}」${s.emoji ?? ""}（音量 ${s.volume}）`, `      音声: ${s.sound}`],
  update_sound: (_, s) => [
    `~ サウンド変更「${s.name}」`,
    ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`),
  ],
  delete_sound: (_, s) => [`- サウンド削除「${s.name}」`],
  create_automod: automodLines,
  update_automod: automodLines,
  delete_automod: (_, s) => [`- AutoMod削除「${s.name}」`],
  update_welcome_screen: ({ channelName }, s) => [
    `~ ウェルカム画面${s.enabled ? "" : "（無効）"}: ${s.description ?? ""}`,
    ...s.channels.map((c) => `      ${c.emoji ?? "・"} #${channelName(c.channel)} — ${c.description}`),
  ],
  update_onboarding: ({ roleName, channelName }, s) => [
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
  ],
  update_widget: ({ channelName }, s) => [
    "~ ウィジェット",
    ...(s.enabled !== undefined ? [`      有効: ${s.enabled}`] : []),
    ...(s.channel !== undefined ? [`      招待先: ${s.channel ? channelName(s.channel) : "なし"}`] : []),
  ],
};
