export const surfaces = ["ticket", "staff", "request", "closed", "log", "dm"] as const;
export const buttonStyles = ["primary", "secondary", "success", "danger"] as const;
export const ratingActions = ["rate1", "rate2", "rate3", "rate4", "rate5"] as const;
export const actions = {
  ticket: ["close"],
  staff: ["claim", "unclaim", "closeRequest", "transcript"],
  request: ["resolved", "notYet"],
  closed: ["reopen", "transcript", "delete"],
  log: ["link"],
  dm: [...ratingActions, "comment"],
} as const;
export type Surface = (typeof surfaces)[number];
export type ButtonStyleName = (typeof buttonStyles)[number];
export type TicketButton = (typeof actions)[Surface][number];
export function isRatingButton(action: TicketButton): action is (typeof ratingActions)[number] {
  return action.startsWith("rate");
}

type Label = { ja: string; en: string; style: ButtonStyleName };
const labels: Record<Exclude<TicketButton, (typeof ratingActions)[number]>, Label> = {
  close: { ja: "クローズ", en: "Close", style: "danger" },
  claim: { ja: "担当する", en: "Claim", style: "primary" },
  unclaim: { ja: "担当をやめる", en: "Unclaim", style: "secondary" },
  closeRequest: { ja: "解決を確認", en: "Ask if resolved", style: "secondary" },
  transcript: { ja: "会話記録", en: "Transcript", style: "secondary" },
  resolved: { ja: "解決した", en: "Yes, resolved", style: "success" },
  notYet: { ja: "まだ解決していない", en: "Not yet", style: "secondary" },
  reopen: { ja: "再オープン", en: "Reopen", style: "secondary" },
  delete: { ja: "今すぐ削除", en: "Delete now", style: "danger" },
  link: { ja: "チャンネルを開く", en: "Open channel", style: "secondary" },
  comment: { ja: "一言を書く", en: "Add a comment", style: "secondary" },
};

export function buttonDefault(action: TicketButton, lang: "ja" | "en") {
  if (isRatingButton(action)) return { label: action.slice(4), style: "secondary" as const };
  const entry = labels[action];
  return { label: entry[lang], style: entry.style };
}

export function discordButtonStyle(style: ButtonStyleName) {
  return buttonStyles.indexOf(style) + 1;
}

export type Template = {
  title?: string;
  description?: string;
  color?: string;
  buttons?: Record<string, { label?: string; style?: ButtonStyleName }>;
};

export function renderText(value: string, vars: Record<string, string>, limit: number) {
  return value
    .replace(/\{(user|number|type|status|details)\}/g, (match, key: string) => vars[key] ?? match)
    .slice(0, limit);
}
