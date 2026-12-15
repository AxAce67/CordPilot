import type { AccessSnapshot } from "../snapshot";

type Names = Pick<AccessSnapshot, "channels" | "roles">;

export const MODULE_LABELS: Record<string, string> = {
  community: "コミュニティ機能",
  security: "セキュリティ",
  staff: "ログ・モデレーション",
  automation: "自動化・Bot",
  tickets: "チケット",
};

const SKIP = new Set(["enabled", "messageId", "key"]);

const LABELS: Record<string, string> = {
  welcome: "参加時の通知",
  leave: "退出時の通知",
  dm: "歓迎DM",
  joinRole: "参加時に付けるロール",
  verification: "参加認証",
  panels: "ロール選択パネル",
  channelId: "投稿先",
  channel: "チャンネル",
  title: "タイトル",
  description: "説明",
  body: "本文",
  color: "色",
  image: "画像",
  link: "リンクボタン",
  label: "ボタンの文字",
  url: "URL",
  style: "表示形式",
  roleIds: "ロール",
  role: "ロール",
  mode: "認証方法",
  verified: "認証後のロール",
  pending: "認証前のロール",
  expiry: "期限を過ぎたとき",
  youngHours: "新しいアカウントとみなす時間",
  youngMode: "新しいアカウントの認証方法",
  raidMinutes: "大量参加時の強化時間（分）",
  raidMode: "大量参加時の認証方法",
  honeypot: "ハニーポット",
  spam: "連投・重複投稿",
  mentions: "大量メンション",
  invite: "招待リンク",
  phishing: "危険なリンク",
  raid: "大量参加",
  young: "新しいアカウント",
  bots: "Botの追加",
  nuke: "管理操作の急増",
  trap: "ハニーポットのチャンネル",
  log: "通知先",
  roles: "除外するロール",
  users: "除外するユーザー",
  channels: "除外するチャンネル",
  domains: "対象のドメイン",
  burst: "投稿数",
  seconds: "集計時間（秒）",
  duplicates: "同じ本文の投稿数",
  mentionCount: "宛先数",
  joins: "参加人数",
  joinSeconds: "参加の集計時間（秒）",
  ageHours: "作成からの時間（時間）",
  changes: "30秒間の操作数",
  clean: "直近の投稿を削除",
  logs: "ログ",
  content: "本文も保存・転送",
  excludeUsers: "記録しないユーザー",
  excludeChannels: "記録しないチャンネル",
  excludeRoles: "記録しないロール",
  automatic: "累積点数による対応",
  thresholds: "対応の基準",
  points: "点数",
  action: "対応",
  days: "保存日数",
  schedule: "定期バックアップ",
  keep: "保存する世代数",
  rules: "ルール",
  commands: "コマンド",
  lobbies: "一時ボイスチャンネルの入口",
  lobby: "入口のチャンネル",
  category: "部屋を作るカテゴリ",
  events: "イベントの告知",
  announce: "作成時に告知",
  reminders: "開始前のリマインド（分）",
  limit: "人数の上限",
  name: "名前",
  profile: "Botの表示",
  nick: "ニックネーム",
  avatar: "アイコン",
  language: "言語",
  denied: "権限がないときの返信",
  waiting: "待ち時間中の返信",
  workflowsOn: "ルール",
  commandsOn: "カスタムコマンド",
  voiceOn: "一時ボイスチャンネル",
  argument: "引数",
  cooldown: "再実行までの秒数",
  reply: "返信",
  trigger: "きっかけ",
  type: "種類",
  hours: "時間",
  keyword: "キーワード",
  weekday: "曜日",
};

const SCOPED: Record<string, string> = {
  "security.minutes": "隔離時間（分）",
  "security.dm": "本人へのDM",
  "community.verification.minutes": "認証の制限時間（分）",
  "community.verification.label": "ボタンの文字",
  "staff.expiry": "警告の有効日数",
  "staff.thresholds.minutes": "タイムアウト（分）",
  "staff.thresholds.action": "対応",
};

const VALUES: Record<string, string> = {
  off: "オフ",
  monitor: "監視のみ",
  delete: "投稿を削除",
  timeout: "一時隔離",
  kick: "キック",
  ban: "BAN",
  buttons: "ボタン",
  select: "選択メニュー",
  button: "ボタン",
  web: "Web認証",
  manual: "手動で承認",
  expire: "参加を取り消す",
  review: "審査に回す",
  daily: "毎日",
  weekly: "毎週",
  new: "新しく作る",
  ja: "日本語",
  en: "英語",
  message: "メッセージ",
  member: "メンバー",
  role: "ロール",
  channel: "チャンネル",
  moderation: "モデレーション",
  security: "セキュリティ",
  server: "サーバー",
  join: "参加",
  keyword: "キーワード",
  ticket: "チケット",
  post: "投稿",
  reply: "返信",
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function value(v: unknown, key: string, names: Names): string {
  if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) return "なし";
  if (typeof v === "boolean") return v ? "オン" : "オフ";
  if (Array.isArray(v)) return v.map((x) => value(x, key, names)).join("、");
  if (typeof v === "number") return String(v);
  if (typeof v !== "string") return JSON.stringify(v);
  if (key === "avatar") return "画像";
  if (/^\d{17,20}$/.test(v)) {
    const channel = names.channels.find((c) => c.id === v);
    if (channel) return "#" + channel.name;
    const role = names.roles.find((r) => r.id === v);
    if (role) return "@" + role.name;
    return v;
  }
  if (
    VALUES[v] &&
    !["title", "description", "body", "name", "label", "nick", "denied", "waiting", "keyword"].includes(key)
  )
    return VALUES[v];
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  const flat = v.replace(/\s+/g, " ").trim();
  return "「" + (flat.length > 60 ? flat.slice(0, 60) + "…" : flat) + "」";
}

function itemLabel(item: unknown, index: number, names: Names) {
  if (!isObject(item)) return String(index + 1);
  if (typeof item.name === "string")
    return (item.description !== undefined && "argument" in item ? "/" : "") + item.name;
  if (typeof item.category === "string") return VALUES[item.category] ?? item.category;
  if (typeof item.points === "number") return item.points + "点";
  if (typeof item.channelId === "string") return value(item.channelId, "channelId", names);
  return String(index + 1);
}

export function describeChanges(module: string, before: unknown, after: unknown, names: Names): string[] {
  const out: string[] = [];
  const label = (keys: string[]) => SCOPED[[module, ...keys].join(".")] ?? LABELS[keys.at(-1)!] ?? keys.at(-1)!;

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
          out.push(item.join(" › ") + ": 削除");
          continue;
        }
        if (left[i] === undefined) out.push(item.join(" › ") + ": 追加");
        walk(item, keys, left[i] ?? {}, right[i]);
      }
      return;
    }
    if (isObject(a) || isObject(b)) {
      if (!isObject(b)) return line("オフ");
      if (!isObject(a) && path.length) line("オン");
      const left = isObject(a) ? a : {};
      for (const key of new Set([...Object.keys(left), ...Object.keys(b)])) {
        if (SKIP.has(key)) continue;
        walk([...path, label([...keys, key])], [...keys, key], left[key], b[key]);
      }
      return;
    }
    if (JSON.stringify(a) === JSON.stringify(b)) return;
    const key = keys.at(-1) ?? "";
    if (a === undefined && value(b, key, names) === "なし") return;
    line(a === undefined ? value(b, key, names) : value(a, key, names) + " → " + value(b, key, names));
  }

  walk([], [], before, after);
  return out;
}
