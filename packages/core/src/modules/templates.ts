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

const labels = {
  close: { label: "Close", style: "danger" },
  claim: { label: "Claim", style: "primary" },
  unclaim: { label: "Unclaim", style: "secondary" },
  closeRequest: { label: "Ask if resolved", style: "secondary" },
  transcript: { label: "Transcript", style: "secondary" },
  resolved: { label: "Yes, resolved", style: "success" },
  notYet: { label: "Not yet", style: "secondary" },
  reopen: { label: "Reopen", style: "secondary" },
  delete: { label: "Delete now", style: "danger" },
  link: { label: "Open channel", style: "secondary" },
  comment: { label: "Add a comment", style: "secondary" },
} as const satisfies Record<
  Exclude<TicketButton, (typeof ratingActions)[number]>,
  { label: string; style: ButtonStyleName }
>;

type ButtonLabel = (typeof labels)[keyof typeof labels]["label"];

export function buttonDefault(action: TicketButton, t: (label: ButtonLabel) => string) {
  if (isRatingButton(action)) return { label: action.slice(4), style: "secondary" as const };
  const { label, style } = labels[action];
  return { label: t(label), style };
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
