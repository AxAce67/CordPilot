import {
  BadgeCheck,
  CalendarDays,
  ChartColumn,
  Database,
  Gavel,
  Gift,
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
  Trophy,
  UserPlus,
  Users,
  Workflow,
} from "lucide-react";

export const sections = [
  ["", "Overview", LayoutDashboard, "Server status and recent activity"],
  ["messages", "Messages", MessageSquare, "Send or schedule messages as the bot"],
  ["stats", "Statistics", ChartColumn, "See how members, messages and voice change"],
  ["events", "Events", CalendarDays, "Scheduled events, announcements and reminders"],
  ["giveaways", "Giveaways & polls", Gift, "Prize draws with a button, and Discord polls"],
  ["levels", "Levels", Trophy, "Levels from messages and voice, with roles as rewards"],
  ["server", "Structure", Hash, "Edit channels, categories and roles"],
  ["permissions", "Permissions", Shield, "Compare and inspect permissions"],
  ["roles", "Auto roles", UserPlus, "Roles given on join and self-assignable roles"],
  ["verification", "Verification", BadgeCheck, "Verify new members before they get access"],
  ["welcome", "Welcome & leave", Mail, "Join and leave messages and welcome DMs"],
  ["security", "Security", ShieldCheck, "Detect and respond to spam and raids"],
  ["members", "Members", Users, "Find members and record warnings or notes"],
  ["logs", "Activity logs", ScrollText, "Record what happens in the server"],
  ["moderation", "Moderation", Gavel, "Timeouts, warnings and Discord AutoMod"],
  ["tickets", "Tickets", Ticket, "Support tickets and their status"],
  ["approvals", "Approvals", Inbox, "Changes waiting for your approval"],
  ["history", "History", History, "Applied changes and reverts"],
  ["automation", "Automation & bot", Workflow, "Scheduled posts and voice channel automation"],
  ["backups", "Backups", Database, "Save and restore the server structure"],
  ["settings", "Server settings", Settings2, "Settings for this server only"],
] as const;

export function isEditor(section: string) {
  return !["", "stats", "tickets", "approvals", "history", "settings"].includes(section);
}

export const navGroups = [
  ["Server", ["", "stats", "server", "permissions", "members", "messages"]],
  ["Community", ["events", "giveaways", "levels", "welcome", "roles", "verification", "tickets", "automation"]],
  ["Safety", ["security", "moderation", "logs"]],
  ["Administration", ["approvals", "history", "backups", "settings"]],
] as const;

export const startSteps = [
  ["security", "Turn on spam protection", "Detect floods and dangerous links automatically."],
  ["logs", "Choose where logs go", "Review deleted messages and joins later."],
  ["backups", "Enable scheduled backups", "Restore channels and roles if something breaks."],
  ["welcome", "Welcome new members", "Greet members in a channel or by DM."],
  ["roles", "Set up auto roles", "Give roles on join or let members pick their own."],
] as const;
