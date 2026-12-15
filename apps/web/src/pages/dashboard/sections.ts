import {
  BadgeCheck,
  Database,
  Gavel,
  Hash,
  History,
  Inbox,
  LayoutDashboard,
  Mail,
  MessageSquare,
  ScrollText,
  Settings2,
  Shield,
  ShieldCheck,
  Ticket,
  UserPlus,
  Users,
  Workflow,
} from "lucide-react";

export const sections = [
  ["", "概要", "Overview", LayoutDashboard, "サーバーの状態と最近の操作", "Server status and recent activity"],
  ["messages", "メッセージ", "Messages", MessageSquare, "Botとしてメッセージを送信・予約します", "Send or schedule messages as the bot"],
  ["server", "サーバー構成", "Structure", Hash, "チャンネル・カテゴリ・ロールを編集します", "Edit channels, categories and roles"],
  ["permissions", "権限", "Permissions", Shield, "ロールやメンバーの権限を比べて確かめます", "Compare and inspect permissions"],
  ["roles", "自動ロール", "Auto roles", UserPlus, "参加時に付けるロールと、自分で選べるロール", "Roles given on join and self-assignable roles"],
  ["verification", "参加認証", "Verification", BadgeCheck, "新しいメンバーを確認してから参加させます", "Verify new members before they get access"],
  ["welcome", "入退室通知", "Welcome & leave", Mail, "参加・退出時のメッセージと歓迎DM", "Join and leave messages and welcome DMs"],
  ["security", "セキュリティ", "Security", ShieldCheck, "スパムや荒らしを検知して対応します", "Detect and respond to spam and raids"],
  ["members", "メンバー", "Members", Users, "メンバーを検索し、警告やメモを残します", "Find members and record warnings or notes"],
  ["logs", "ログ管理", "Activity logs", ScrollText, "サーバーで起きたことを記録します", "Record what happens in the server"],
  ["moderation", "モデレーション", "Moderation", Gavel, "タイムアウト・警告とDiscordのAutoMod", "Timeouts, warnings and Discord AutoMod"],
  ["tickets", "チケット", "Tickets", Ticket, "問い合わせの受付と対応状況", "Support tickets and their status"],
  ["approvals", "承認", "Approvals", Inbox, "あなたの承認を待っている変更", "Changes waiting for your approval"],
  ["history", "操作履歴", "History", History, "適用した変更の記録と取り消し", "Applied changes and reverts"],
  ["automation", "自動化・Bot設定", "Automation & bot", Workflow, "決まった時刻の投稿やボイスチャンネルの自動化", "Scheduled posts and voice channel automation"],
  ["backups", "バックアップ", "Backups", Database, "サーバー構成の保存と復元", "Save and restore the server structure"],
  ["settings", "サーバー設定", "Server settings", Settings2, "このサーバーだけに効く設定です", "Settings for this server only"],
] as const;

export function isEditor(section: string) {
  return !["", "tickets", "approvals", "history", "settings"].includes(section);
}

export const navGroups = [
  ["サーバー", "Server", ["", "server", "permissions", "members", "messages"]],
  ["コミュニティ", "Community", ["welcome", "roles", "verification", "tickets", "automation"]],
  ["安全管理", "Safety", ["security", "moderation", "logs"]],
  ["管理", "Administration", ["approvals", "history", "backups", "settings"]],
] as const;

export const startSteps = [
  ["security", "スパム・荒らし対策をオンにする", "Turn on spam protection", "連投や危険なリンクを自動で検知します。", "Detect floods and dangerous links automatically."],
  ["logs", "ログの送信先を決める", "Choose where logs go", "削除されたメッセージや入退室を後から確認できます。", "Review deleted messages and joins later."],
  ["backups", "定期バックアップを有効にする", "Enable scheduled backups", "壊れたときに、チャンネルやロールの構成を戻せます。", "Restore channels and roles if something breaks."],
  ["welcome", "参加したメンバーを歓迎する", "Welcome new members", "参加時にチャンネルやDMで案内を送ります。", "Greet members in a channel or by DM."],
  ["roles", "自動ロールを設定する", "Set up auto roles", "参加時のロール付与や、自分で選べるロールを用意します。", "Give roles on join or let members pick their own."],
] as const;
