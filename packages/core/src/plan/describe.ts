import { isLang, LANG_NAMES, t, type Key } from "../i18n";
import type { AccessSnapshot } from "../snapshot";

type Names = Pick<AccessSnapshot, "channels" | "roles">;

export const MODULE_LABELS: Record<string, Key> = {
  community: "Community features",
  security: "Security",
  staff: "Logs and moderation",
  automation: "Automation and bot",
  tickets: "Tickets",
  levels: "Levels",
};

const SKIP = new Set(["enabled", "messageId", "key"]);

const LABELS: Record<string, Key> = {
  welcome: "Join message",
  leave: "Leave message",
  dm: "Welcome DM",
  joinRole: "Roles given on joining",
  verification: "Verification",
  panels: "Role panels",
  channelId: "Destination channel",
  channel: "Channel",
  title: "Title",
  description: "Description",
  body: "Text",
  color: "Color",
  image: "Image",
  link: "Link button",
  label: "Button label",
  url: "URL",
  style: "Layout",
  roleIds: "Role",
  role: "Role",
  mode: "Verification method",
  verified: "Role after verification",
  pending: "Role before verification",
  expiry: "When time runs out",
  youngHours: "Accounts count as new for (hours)",
  youngMode: "Method for new accounts",
  raidMinutes: "Stricter after many joins for (minutes)",
  raidMode: "Method during many joins",
  honeypot: "Honeypot",
  spam: "Repeated and duplicate posts",
  mentions: "Mass mentions",
  invite: "Invite links",
  phishing: "Dangerous links",
  raid: "Many joins",
  young: "New accounts",
  bots: "Bots added",
  nuke: "Surge of admin actions",
  trap: "Honeypot channel",
  log: "Notification channel",
  roles: "Exempt roles",
  users: "Exempt users",
  channels: "Exempt channels",
  domains: "Blocked domains",
  burst: "Number of posts",
  seconds: "Period (seconds)",
  duplicates: "Posts with the same text",
  mentionCount: "Number of mentions",
  joins: "Number of joins",
  joinSeconds: "Join period (seconds)",
  ageHours: "Account age (hours)",
  changes: "Actions in 30 seconds",
  clean: "Delete recent posts",
  logs: "Logs",
  content: "Keep and forward message text",
  excludeUsers: "Users not logged",
  excludeChannels: "Channels not logged",
  excludeRoles: "Roles not logged",
  automatic: "Actions by total points",
  thresholds: "Action thresholds",
  points: "Points",
  action: "Action",
  days: "Days kept",
  schedule: "Regular backups",
  keep: "Backups kept",
  rules: "Workflows",
  commands: "Commands",
  lobbies: "Lobbies for temporary voice channels",
  lobby: "Lobby channel",
  category: "Category for rooms",
  events: "Event notices",
  announce: "Announce new events",
  reminders: "Reminders before the start (minutes)",
  limit: "Limit of people",
  name: "Name",
  profile: "Bot appearance",
  nick: "Nickname",
  avatar: "Icon",
  language: "Language",
  denied: "Reply without permission",
  waiting: "Reply during cooldown",
  workflowsOn: "Workflows",
  commandsOn: "Custom commands",
  voiceOn: "Temporary voice channels",
  argument: "Argument",
  cooldown: "Cooldown (seconds)",
  reply: "Reply",
  trigger: "Trigger",
  type: "Type",
  hours: "Hours",
  keyword: "Keyword",
  weekday: "Weekday",
  on: "Levels",
  messageXp: "XP per message",
  voiceXp: "XP per minute in voice",
  notice: "Level-up message",
  rewards: "Role rewards",
  level: "Level",
  keepRoles: "Keep lower reward roles",
};

const SCOPED: Record<string, Key> = {
  "security.minutes": "Quarantine (minutes)",
  "security.dm": "DM to the person",
  "community.verification.minutes": "Time limit for verification (minutes)",
  "community.verification.label": "Button label",
  "levels.excludeChannels": "Channels without XP",
  "levels.excludeRoles": "Roles without XP",
  "staff.expiry": "Days a warning counts",
  "staff.thresholds.minutes": "Timeout (minutes)",
  "staff.thresholds.action": "Action",
};

const VALUES: Record<string, Key> = {
  off: "Off",
  monitor: "Watch only",
  delete: "Delete the post",
  timeout: "Quarantine",
  kick: "Kick",
  ban: "Ban",
  buttons: "Buttons",
  select: "Select menu",
  button: "Buttons",
  web: "Web verification",
  manual: "Approve by hand",
  expire: "Undo the join",
  review: "Send to review",
  daily: "daily",
  weekly: "weekly",
  new: "New channel",
  message: "Message",
  member: "Member",
  role: "Role",
  channel: "Channel",
  moderation: "Moderation",
  security: "Security",
  server: "Server",
  join: "Joins",
  keyword: "Keyword",
  ticket: "Tickets",
  post: "Post",
  reply: "Reply",
  here: "Where they are",
};

export const labelOf = (labels: Record<string, Key>, key: string) => (labels[key] ? t(labels[key]) : key);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const isEmpty = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);

function value(v: unknown, key: string, names: Names): string {
  if (isEmpty(v)) return t("none");
  if (typeof v === "boolean") return v ? t("On") : t("Off");
  if (Array.isArray(v)) return v.map((x) => value(x, key, names)).join(", ");
  if (typeof v === "number") return String(v);
  if (typeof v !== "string") return JSON.stringify(v);
  if (key === "avatar") return t("Image");
  if (/^\d{17,20}$/.test(v)) {
    const channel = names.channels.find((c) => c.id === v);
    if (channel) return "#" + channel.name;
    const role = names.roles.find((r) => r.id === v);
    if (role) return "@" + role.name;
    return v;
  }
  if (key === "language" && isLang(v)) return LANG_NAMES[v];
  if (
    VALUES[v] &&
    !["title", "description", "body", "name", "label", "nick", "denied", "waiting", "keyword"].includes(key)
  )
    return t(VALUES[v]);
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  const flat = v.replace(/\s+/g, " ").trim();
  return `"${flat.length > 60 ? flat.slice(0, 60) + "…" : flat}"`;
}

function itemLabel(item: unknown, index: number, names: Names) {
  if (!isObject(item)) return String(index + 1);
  if (typeof item.name === "string")
    return (item.description !== undefined && "argument" in item ? "/" : "") + item.name;
  if (typeof item.category === "string") return labelOf(VALUES, item.category);
  if (typeof item.level === "number") return t("Level {level}", { level: item.level });
  if (typeof item.points === "number") return t("{points} points", { points: item.points });
  if (typeof item.channelId === "string") return value(item.channelId, "channelId", names);
  return String(index + 1);
}

export function describeChanges(module: string, before: unknown, after: unknown, names: Names): string[] {
  const out: string[] = [];
  const label = (keys: string[]) =>
    labelOf({ ...LABELS, [keys.at(-1)!]: SCOPED[[module, ...keys].join(".")] ?? LABELS[keys.at(-1)!]! }, keys.at(-1)!);

  function walk(path: string[], keys: string[], a: unknown, b: unknown) {
    const line = (text: string) => out.push((path.length ? path.join(" › ") + ": " : "") + text);
    if (Array.isArray(a) || Array.isArray(b)) {
      const left = (a ?? []) as unknown[];
      const right = (b ?? []) as unknown[];
      if (![...left, ...right].some(isObject)) {
        if (JSON.stringify(left) !== JSON.stringify(right))
          line(value(left, keys.at(-1)!, names) + " → " + value(right, keys.at(-1)!, names));
        return;
      }
      for (let i = 0; i < Math.max(left.length, right.length); i++) {
        const item = [...path, itemLabel(right[i] ?? left[i], i, names)];
        if (right[i] === undefined) {
          out.push(t("{name}: deleted", { name: item.join(" › ") }));
          continue;
        }
        if (left[i] === undefined) out.push(t("{name}: added", { name: item.join(" › ") }));
        walk(item, keys, left[i] ?? {}, right[i]);
      }
      return;
    }
    if (isObject(a) || isObject(b)) {
      if (!isObject(b)) return line(t("Off"));
      if (!isObject(a) && path.length) line(t("On"));
      const left = isObject(a) ? a : {};
      for (const key of new Set([...Object.keys(left), ...Object.keys(b)])) {
        if (SKIP.has(key)) continue;
        walk([...path, label([...keys, key])], [...keys, key], left[key], b[key]);
      }
      return;
    }
    if (JSON.stringify(a) === JSON.stringify(b)) return;
    const key = keys.at(-1) ?? "";
    if (a === undefined && isEmpty(b)) return;
    line(a === undefined ? value(b, key, names) : value(a, key, names) + " → " + value(b, key, names));
  }

  walk([], [], before, after);
  return out;
}
