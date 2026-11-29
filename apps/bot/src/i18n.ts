export type Lang = "ja" | "en";

const STRINGS = {
  created: { ja: "チケットを作成しました: {channel}", en: "Your ticket is ready: {channel}" },
  alreadyOpen: { ja: "すでに開いているチケットがあります: {channels}", en: "You already have an open ticket: {channels}" },
  disabled: { ja: "チケット機能は現在停止しています。", en: "Tickets are currently disabled." },
  stalePanel: { ja: "このパネルは古くなっています。サーバーの管理者に伝えてください。", en: "This panel is out of date. Please tell a server admin." },
  busy: { ja: "チケットを作成中です。少し待ってください。", en: "Your ticket is being created, please wait." },
  missingPerms: {
    ja: "Botに次の権限がないため操作できませんでした: {perms}。サーバーの管理者に伝えてください。",
    en: "The bot is missing these permissions: {perms}. Please tell a server admin.",
  },
  missingPlace: {
    ja: "チケットの作成先（{place}）が見つかりません。サーバーの管理者に伝えてください。",
    en: "The ticket destination ({place}) no longer exists. Please tell a server admin.",
  },
  failed: { ja: "うまくいきませんでした。時間をおいてもう一度試してください。", en: "Something went wrong. Please try again later." },
  notStaff: { ja: "この操作はスタッフだけが行えます。", en: "Only staff can do this." },
  notTicket: { ja: "このコマンドはチケットの中で使ってください。", en: "Use this command inside a ticket." },
  ticketClosed: { ja: "このチケットはクローズされています。", en: "This ticket is closed." },
  ticketOpenNow: { ja: "このチケットはすでに開いています。", en: "This ticket is already open." },
  openedBy: { ja: "作成者", en: "Opened by" },
  claimedBy: { ja: "担当", en: "Claimed by" },
  unclaimed: { ja: "未定", en: "Unclaimed" },
  welcomeDefault: {
    ja: "スタッフが確認するまで少しお待ちください。内容をできるだけ詳しく書いてください。",
    en: "A staff member will be with you shortly. Please describe your issue in as much detail as you can.",
  },
  claim: { ja: "担当する", en: "Claim" },
  unclaim: { ja: "担当をやめる", en: "Unclaim" },
  close: { ja: "クローズ", en: "Close" },
  closeRequest: { ja: "解決を確認", en: "Ask to close" },
  reopen: { ja: "再オープン", en: "Reopen" },
  delete: { ja: "削除", en: "Delete" },
  transcript: { ja: "会話記録", en: "Transcript" },
  resolved: { ja: "解決した", en: "Resolved" },
  notYet: { ja: "まだ", en: "Not yet" },
  claimedNow: { ja: "{user} が担当します。", en: "{user} is handling this ticket." },
  unclaimedNow: { ja: "{user} が担当をやめました。", en: "{user} is no longer handling this ticket." },
  alreadyClaimed: { ja: "{user} がすでに担当しています。", en: "{user} has already claimed this ticket." },
  closeModalTitle: { ja: "チケットをクローズ", en: "Close ticket" },
  closeReason: { ja: "理由（任意）", en: "Reason (optional)" },
  closedTitle: { ja: "🔒 チケットをクローズしました", en: "🔒 Ticket closed" },
  closedBy: { ja: "クローズした人", en: "Closed by" },
  reason: { ja: "理由", en: "Reason" },
  deleteAt: { ja: "このチケットは {time} に削除されます。", en: "This ticket will be deleted {time}." },
  reopenedNow: { ja: "🔓 {user} がチケットを再オープンしました。", en: "🔓 {user} reopened this ticket." },
  deletingNow: { ja: "このチケットを削除します…", en: "Deleting this ticket…" },
  closeRequestText: {
    ja: "{opener} さん、問題は解決しましたか？ 応答がない場合は {time} に自動でクローズします。",
    en: "{opener}, is your issue resolved? If there is no answer, this ticket closes {time}.",
  },
  notYetReply: { ja: "了解しました。スタッフに引き続き対応してもらいます。", en: "Got it. Staff will keep helping you." },
  onlyOpener: { ja: "このボタンはチケットの作成者だけが押せます。", en: "Only the person who opened this ticket can use this." },
  memberAdded: { ja: "{user} をチケットに追加しました。", en: "Added {user} to this ticket." },
  memberRemoved: { ja: "{user} をチケットから外しました。", en: "Removed {user} from this ticket." },
  renamed: { ja: "名前を {name} に変更しました。", en: "Renamed to {name}." },
  transcriptDm: { ja: "{guild} のチケット #{number}（{type}）の会話記録です。", en: "Transcript of ticket #{number} ({type}) in {guild}." },
  transcriptReady: { ja: "会話記録を作成しました。", en: "Here is the transcript." },
  noContentIntent: {
    ja: "BotのMessage Content Intentが無効なため、他の人のメッセージ本文は記録されていません。",
    en: "The bot's Message Content intent is disabled, so other people's message text is not included.",
  },
  reasonInactive: { ja: "一定時間やり取りがなかったため自動でクローズ", en: "Closed automatically after inactivity" },
  reasonLeft: { ja: "作成者がサーバーを退出したため自動でクローズ", en: "Closed automatically because the opener left" },
  reasonNoResponse: { ja: "解決確認に応答がなかったため自動でクローズ", en: "Closed automatically: no answer to the close request" },
  reasonResolved: { ja: "作成者が解決を確認", en: "The opener confirmed it was resolved" },
  logCreated: { ja: "🎫 {ticket} を {user} が作成（{type}）", en: "🎫 {ticket} opened by {user} ({type})" },
  logClaimed: { ja: "🙋 {ticket} を {user} が担当", en: "🙋 {ticket} claimed by {user}" },
  logClosed: { ja: "🔒 {ticket} を {user} がクローズ：{reason}", en: "🔒 {ticket} closed by {user}: {reason}" },
  logReopened: { ja: "🔓 {ticket} を {user} が再オープン", en: "🔓 {ticket} reopened by {user}" },
  logDeleted: { ja: "🗑️ {ticket} を削除", en: "🗑️ {ticket} deleted" },
  logChannelGone: { ja: "⚠️ {ticket} のチャンネルが手動で削除されたため、記録上もクローズしました", en: "⚠️ {ticket} was deleted manually; marked as deleted" },
  noReason: { ja: "（なし）", en: "(none)" },
  system: { ja: "自動処理", en: "Automation" },
} as const;

export type MessageKey = keyof typeof STRINGS;

export function t(lang: Lang, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return STRINGS[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

export const langOf = (locale: string | null | undefined): Lang => (locale?.startsWith("ja") ? "ja" : "en");
