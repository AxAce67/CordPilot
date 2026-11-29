export type Lang = "ja" | "en";

const STRINGS = {
  created: { ja: "チケットを作成しました。続きはこちらでどうぞ: {channel}", en: "Your ticket is ready. Continue here: {channel}" },
  alreadyOpen: { ja: "対応中のチケットがあります。こちらで続けてください: {channels}", en: "You already have an open ticket. Please continue there: {channels}" },
  disabled: { ja: "チケットの受付は現在停止しています。", en: "Tickets are not being accepted right now." },
  stalePanel: { ja: "このボタンは古くなっています。サーバーの管理者に伝えてください。", en: "This button is out of date. Please tell a server admin." },
  busy: { ja: "チケットを作成しています。少しお待ちください。", en: "Your ticket is being created. Please wait a moment." },
  missingPerms: {
    ja: "Botに次の権限がないため実行できませんでした: {perms}。サーバーの管理者に伝えてください。",
    en: "The bot is missing these permissions: {perms}. Please tell a server admin.",
  },
  missingPlace: { ja: "チケットの作成先が見つかりません。サーバーの管理者に伝えてください。", en: "The place for new tickets no longer exists. Please tell a server admin." },
  failed: { ja: "うまくいきませんでした。時間をおいてもう一度お試しください。", en: "Something went wrong. Please try again later." },
  staffOnly: { ja: "スタッフ用の操作です。", en: "This is for staff only." },
  notTicket: { ja: "このコマンドはチケットの中で使ってください。", en: "Use this command inside a ticket." },
  ticketClosed: { ja: "このチケットはクローズされています。", en: "This ticket is closed." },
  ticketOpenNow: { ja: "このチケットは対応中です。", en: "This ticket is still open." },
  onlyOpener: { ja: "チケットを作成した方だけが選べます。", en: "Only the person who opened this ticket can answer." },
  done: { ja: "完了しました。", en: "Done." },

  statusWaiting: { ja: "対応待ち", en: "Waiting" },
  statusActive: { ja: "対応中", en: "In progress" },
  statusConfirming: { ja: "解決確認中", en: "Awaiting confirmation" },
  statusClosed: { ja: "クローズ", en: "Closed" },
  statusDeleted: { ja: "削除済み", en: "Deleted" },
  priority_low: { ja: "低", en: "Low" },
  priority_normal: { ja: "通常", en: "Normal" },
  priority_high: { ja: "高", en: "High" },
  priority_urgent: { ja: "緊急", en: "Urgent" },

  openedAgo: { ja: "作成 {time}", en: "Opened {time}" },
  claimedLine: { ja: "担当 {user}", en: "Handled by {user}" },
  greeting: { ja: "{user} さん、お問い合わせありがとうございます。", en: "Thanks for reaching out, {user}." },
  welcomeDefault: {
    ja: "スタッフが確認するまでお待ちください。状況をできるだけ詳しく書いていただけると、早く解決できます。",
    en: "A staff member will be with you soon. The more detail you share, the faster we can help.",
  },
  close: { ja: "クローズ", en: "Close" },

  staffTitle: { ja: "スタッフ用", en: "Staff" },
  staffLine: { ja: "担当 {claimed} ・ 優先度 {priority}", en: "Handled by {claimed} ・ Priority {priority}" },
  unclaimed: { ja: "未定", en: "nobody yet" },
  claim: { ja: "担当する", en: "Claim" },
  unclaim: { ja: "担当をやめる", en: "Unclaim" },
  askResolved: { ja: "解決を確認", en: "Ask if resolved" },
  transcript: { ja: "会話記録", en: "Transcript" },
  priorityPlaceholder: { ja: "優先度を変更", en: "Change priority" },
  claimedNotice: { ja: "{user} が対応します。", en: "{user} is now handling this ticket." },
  unclaimedNotice: { ja: "{user} が担当から外れました。", en: "{user} is no longer handling this ticket." },
  alreadyClaimed: { ja: "{user} がすでに担当しています。", en: "{user} is already handling this ticket." },

  resolvedQuestion: { ja: "{user} さん、問題は解決しましたか？", en: "{user}, is your issue resolved?" },
  autoCloseAt: { ja: "返答がない場合は {time} に自動でクローズします。", en: "If there is no answer, this ticket closes {time}." },
  resolved: { ja: "解決した", en: "Yes, resolved" },
  notYet: { ja: "まだ解決していない", en: "Not yet" },
  answeredResolved: { ja: "解決済みとしてクローズします。", en: "Closing as resolved." },
  answeredNotYet: { ja: "引き続きスタッフが対応します。", en: "Staff will keep helping you." },

  closeModalTitle: { ja: "チケットをクローズしますか？", en: "Close this ticket?" },
  closeReason: { ja: "理由（任意）", en: "Reason (optional)" },
  closedTitle: { ja: "クローズしました", en: "Ticket closed" },
  closedLine: { ja: "クローズした人 {user} ・ 理由 {reason}", en: "Closed by {user} ・ Reason: {reason}" },
  deleteAt: { ja: "このチャンネルは {time} に削除されます。", en: "This channel will be deleted {time}." },
  transcriptFailed: {
    ja: "会話記録を保存できなかったため、自動削除を止めています。「会話記録」で保存し直してから削除してください。",
    en: "The transcript could not be saved, so automatic deletion is paused. Save it with Transcript before deleting.",
  },
  reopen: { ja: "再オープン", en: "Reopen" },
  deleteNow: { ja: "今すぐ削除", en: "Delete now" },
  reopenedBy: { ja: "{user} が再オープンしました。", en: "Reopened by {user}." },
  deleting: { ja: "このチケットを削除しています。", en: "Deleting this ticket." },

  dmClosedTitle: { ja: "{guild} のチケット {ticket} をクローズしました", en: "Your ticket {ticket} in {guild} was closed" },
  dmReason: { ja: "理由 {reason}", en: "Reason: {reason}" },
  dmTranscript: { ja: "会話記録を添付しています。", en: "The transcript is attached." },
  ratePrompt: { ja: "対応はいかがでしたか？", en: "How was your experience?" },
  rateThanks: { ja: "評価 {rating} / 5 ありがとうございました。", en: "You rated {rating} / 5. Thank you!" },
  addComment: { ja: "一言を書く", en: "Add a comment" },
  commentTitle: { ja: "ご意見・ご感想", en: "Your feedback" },
  commentLabel: { ja: "よかった点や改善してほしい点（任意）", en: "What went well or could be better (optional)" },

  cardOpener: { ja: "作成者 {user}", en: "Opened by {user}" },
  cardClaimed: { ja: "担当 {user}", en: "Handled by {user}" },
  cardPriority: { ja: "優先度 {priority}", en: "Priority {priority}" },
  cardCreated: { ja: "作成 {time}", en: "Opened {time}" },
  cardFirstReply: { ja: "初回返信まで {duration}", en: "First reply in {duration}" },
  cardResolved: { ja: "解決まで {duration}", en: "Resolved in {duration}" },
  cardClosedBy: { ja: "クローズ {user} ・ 理由 {reason}", en: "Closed by {user} ・ Reason: {reason}" },
  cardRating: { ja: "評価 {rating} / 5", en: "Rating {rating} / 5" },
  openChannel: { ja: "チャンネルを開く", en: "Open channel" },
  transcriptOf: { ja: "{ticket} の会話記録", en: "Transcript of {ticket}" },
  noContentIntent: {
    ja: "BotのMessage Content Intentが無効なため、他の人のメッセージ本文は記録されていません。",
    en: "The bot's Message Content intent is disabled, so other people's message text is not included.",
  },

  reasonInactive: { ja: "一定時間やり取りがなかったため自動でクローズ", en: "Closed automatically after inactivity" },
  reasonLeft: { ja: "作成者がサーバーを退出したため自動でクローズ", en: "Closed automatically because the opener left" },
  reasonNoResponse: { ja: "解決確認に返答がなかったため自動でクローズ", en: "Closed automatically: no answer to the resolution check" },
  reasonResolved: { ja: "作成者が解決を確認", en: "The opener confirmed it was resolved" },
  noReason: { ja: "なし", en: "none" },
  system: { ja: "自動処理", en: "automation" },

  memberAdded: { ja: "{user} をチケットに追加しました。", en: "Added {user} to this ticket." },
  memberRemoved: { ja: "{user} をチケットから外しました。", en: "Removed {user} from this ticket." },
  renamed: { ja: "名前を {name} に変更しました。", en: "Renamed to {name}." },
  transcriptReady: { ja: "会話記録を作成しました。", en: "Here is the transcript." },
} as const;

export type MessageKey = keyof typeof STRINGS;

export function t(lang: Lang, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return STRINGS[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

export const langOf = (locale: string | null | undefined): Lang => (locale?.startsWith("ja") ? "ja" : "en");
