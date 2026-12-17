import type { ApprovalMode } from "@cordpilot/db";
import type { Key } from "./i18n";
import type { PermissionName } from "./permissions";
import type { Rule } from "./security/schema";

export const PERMISSIONS = {
  CreateInstantInvite: "Create invite",
  KickMembers: "Kick members",
  BanMembers: "Ban members",
  Administrator: "Administrator",
  ManageChannels: "Manage channels",
  ManageGuild: "Manage server",
  AddReactions: "Add reactions",
  ViewAuditLog: "View audit log",
  PrioritySpeaker: "Priority speaker",
  Stream: "Video and screen share",
  ViewChannel: "View channel",
  SendMessages: "Send messages",
  SendTTSMessages: "Send text-to-speech messages",
  ManageMessages: "Manage messages",
  EmbedLinks: "Embed links",
  AttachFiles: "Attach files",
  ReadMessageHistory: "Read message history",
  MentionEveryone: "Mention @everyone, @here and all roles",
  UseExternalEmojis: "Use external emoji",
  ViewGuildInsights: "View server insights",
  Connect: "Connect",
  Speak: "Speak",
  MuteMembers: "Mute members",
  DeafenMembers: "Deafen members",
  MoveMembers: "Move members",
  UseVAD: "Use voice activity",
  ChangeNickname: "Change nickname",
  ManageNicknames: "Manage nicknames",
  ManageRoles: "Manage roles",
  ManageWebhooks: "Manage webhooks",
  ManageEmojisAndStickers: "Manage emoji and stickers",
  ManageGuildExpressions: "Manage expressions",
  UseApplicationCommands: "Use application commands",
  RequestToSpeak: "Request to speak",
  ManageEvents: "Manage events",
  ManageThreads: "Manage threads",
  CreatePublicThreads: "Create public threads",
  CreatePrivateThreads: "Create private threads",
  UseExternalStickers: "Use external stickers",
  SendMessagesInThreads: "Send messages in threads",
  UseEmbeddedActivities: "Use activities",
  ModerateMembers: "Time out members",
  ViewCreatorMonetizationAnalytics: "View monetization analytics",
  UseSoundboard: "Use soundboard",
  CreateGuildExpressions: "Create expressions",
  CreateEvents: "Create events",
  UseExternalSounds: "Use external sounds",
  SendVoiceMessages: "Send voice messages",
  SetVoiceChannelStatus: "Set voice channel status",
  SendPolls: "Create polls",
  UseExternalApps: "Use external apps",
  PinMessages: "Pin messages",
  BypassSlowmode: "Bypass slowmode",
} as const satisfies Record<PermissionName, Key>;

export const MODES = {
  readonly: "Read only",
  always: "Ask every time",
  auto: "Auto",
  off: "Full access",
} as const satisfies Record<ApprovalMode, Key>;

export const RULES = {
  honeypot: "Honeypot",
  spam: "Spam & duplicates",
  mentions: "Mass mentions",
  invite: "Discord invites",
  phishing: "Blocked domains",
  raid: "Raid protection",
  young: "Account age",
  bots: "Bot protection",
  nuke: "Anti-Nuke",
} as const satisfies Record<Rule, Key>;

export const EVENTS = {
  delete: "Deleted",
  create: "Newly created",
  edit: "Edited",
  join: "Joined",
  leave: "Left",
  nickname: "Nickname changed",
  timeout: "Timeout",
  remove_timeout: "Timeout removed",
  grant: "Given",
  revoke: "Revoked",
  move: "Moved",
  mute: "Muted",
  unmute: "Unmuted",
  permissions: "Permissions changed",
  update: "Settings changed",
  bot_add: "Bot added",
  webhook_create: "Webhook created",
  kick: "Kick",
  ban: "Ban",
  unban: "Unban",
  warn: "Warning",
} as const satisfies Record<string, Key>;

const OUTCOMES = {
  pending: "Responding",
  monitor: "Monitor only",
  protected: "Protected",
  delete: "Delete the message",
  timeout: "Timeout",
  kick: "Kick",
  ban: "Ban",
  dm: "DM",
  clean: "Recent messages deleted",
  failed: "Failed",
  log: "Notice",
  "already restricted": "Already restricted",
} as const satisfies Record<string, Key>;

type Label = (typeof OUTCOMES)[keyof typeof OUTCOMES];
const isOutcome = (value: string): value is keyof typeof OUTCOMES => value in OUTCOMES;

/** Turns a stored outcome such as "delete, dm failed" into words. */
export function outcomeText(outcome: string, t: (key: Label) => string) {
  const word = (value: string) => (isOutcome(value) ? t(OUTCOMES[value]) : value);
  return outcome
    .split(", ")
    .map((part) => (isOutcome(part) ? word(part) : part.split(" ").map(word).join(" ")))
    .join(" / ");
}
