import { MODULE_LABELS } from "../plan/describe";
import type { Formatters } from "./context";

export const moduleLines: Formatters<
  | "set_approval_mode"
  | "lockdown"
  | "trap_notice"
  | "publish"
  | "staff_case"
  | "assign_ticket"
  | "review_member"
  | "post_panel"
  | "update_panel"
  | "delete_panel_message"
  | "set_module_config"
> = {
  set_approval_mode: (_, s) => [`~ 承認モードの変更: ${s.from} → ${s.mode}`],
  lockdown: ({ channelNames }, s) => [
    `${s.unlock ? "ロック解除" : "投稿制限 @everyone"} #${channelNames.get(s.channelId) ?? s.channelId}`,
  ],
  trap_notice: ({ channelNames }, s) => [`投稿禁止の警告を投稿 #${channelNames.get(s.channelId) ?? s.channelId}`],
  publish: ({ channelNames }, s) => [`投稿 #${channelNames.get(s.channelId) ?? s.channelId}`, ...s.summary.split("\n")],
  staff_case: (_, s) => {
    const e = s.entry;
    if (e.action === "revoke") return [`記録を取り消し ${e.user} / ${e.caseId} · ${s.total}点`];
    if (e.action === "note") return [`スタッフメモを追加 ${e.user}`];
    return [
      `警告 ${e.user} +${e.points} → ${s.total}点`,
      e.reason,
      s.days ? `${s.days}日間` : "無期限",
      ...(s.dm ? ["本人へDM"] : []),
      ...(s.review ? ["BAN審査（自動BANなし）"] : []),
    ];
  },
  assign_ticket: (_, s) => [`#${s.number} 担当: ${s.from ?? "未割当"} → ${s.to ?? "未割当"}`],
  review_member: (_, s) => [`参加の確認 ${s.user}: ${s.approve ? "許可する" : "断る"}`],
  post_panel: ({ channelNames }, s) => [
    `+ パネルを投稿「${s.panelKey}」in #${channelNames.get(s.channelId) ?? s.channelId}`,
  ],
  update_panel: ({ channelNames }, s) => [
    `~ パネルを更新「${s.panelKey}」in #${channelNames.get(s.channelId) ?? s.channelId}`,
  ],
  delete_panel_message: (_, s) => [`- パネルを削除「${s.panelKey}」`],
  set_module_config: (_, s) => [
    `~ ${MODULE_LABELS[s.module] ?? s.module}の設定を変更`,
    ...s.summary.map((x) => `      ${x}`),
  ],
};
