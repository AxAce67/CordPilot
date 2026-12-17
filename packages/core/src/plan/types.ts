import type { Lang } from "../i18n";
export type RoleRef = { kind: "role"; id: string } | { kind: "newRole"; name: string };

export type OverwriteTarget = RoleRef | { kind: "member"; id: string };

export interface OverwritePlan {
  target: OverwriteTarget;
  allow: string;
  deny: string;
}

export type ChannelRef = { kind: "existing"; id: string } | { kind: "new"; ref: string };

export type ParentRef = ChannelRef | null;

export type ApiBody = Record<string, unknown>;

export interface AutoModActionPlan {
  type: number;
  metadata: ApiBody;
  channel?: ChannelRef;
}

export interface OnboardingPromptPlan {
  id?: string;
  title: string;
  type: number;
  singleSelect: boolean;
  required: boolean;
  inOnboarding: boolean;
  options: {
    title: string;
    description: string | null;
    emoji: string | null;
    roles: RoleRef[];
    channels: ChannelRef[];
  }[];
}

export interface ChannelOrderGroup {
  label: string;
  channels: ChannelRef[];
}

export type Step =
  | { op: "create_role"; name: string; body: ApiBody }
  | { op: "update_role"; roleId: string; name: string; body: ApiBody }
  | { op: "delete_role"; roleId: string; name: string }
  | { op: "reorder_roles"; order: RoleRef[] }
  | {
      op: "create_channel";
      ref: string;
      name: string;
      type: number;
      parent: ParentRef;
      body: ApiBody;
      overwrites?: OverwritePlan[];
    }
  | {
      op: "update_channel";
      channelId: string;
      name: string;
      type: number;
      parent?: ParentRef;
      body: ApiBody;
      overwrites?: OverwritePlan[];
    }
  | { op: "delete_channel"; channelId: string; name: string; type: number }
  | { op: "reorder_channels"; groups: ChannelOrderGroup[] }
  | { op: "update_guild"; body: ApiBody; channels: Record<string, ChannelRef | null> }
  | {
      op: "add_member_role" | "remove_member_role";
      userId: string;
      user: string;
      roleId: string;
      role: string;
      reason?: string;
    }
  | {
      op: "update_member";
      userId: string;
      user: string;
      body: ApiBody;
      timeoutMinutes?: number | null;
      reason?: string;
    }
  | { op: "kick_member" | "unban_member"; userId: string; user: string; reason?: string }
  | { op: "ban_member"; userId: string; user: string; deleteMessageSeconds: number; reason?: string }
  | { op: "prune_members"; days: number; roles: string[]; count: number; reason?: string }
  | { op: "set_guild_image"; field: "icon" | "banner" | "splash"; url: string | null }
  | { op: "create_invite"; channelId: string; channel: string; body: ApiBody }
  | { op: "delete_invite"; code: string }
  | { op: "create_webhook"; channelId: string; channel: string; name: string }
  | { op: "delete_webhook"; webhookId: string; name: string }
  | { op: "create_event"; name: string; body: ApiBody; image?: string }
  | { op: "update_event"; eventId: string; name: string; body: ApiBody; image?: string | null }
  | { op: "delete_event"; eventId: string; name: string }
  | { op: "create_template"; name: string; body: ApiBody }
  | { op: "sync_template" | "delete_template"; code: string; name: string }
  | { op: "start_stage"; channelId: string; channel: string; topic: string }
  | { op: "end_stage"; channelId: string; channel: string }
  | { op: "create_thread"; channelId: string; channel: string; name: string; body: ApiBody; message?: string }
  | { op: "update_thread"; threadId: string; name: string; body: ApiBody }
  | { op: "delete_thread"; threadId: string; name: string }
  | { op: "send_message"; channelId: string; channel: string; body: ApiBody }
  | { op: "edit_message"; channelId: string; messageId: string; summary: string; body: ApiBody }
  | {
      op: "delete_messages";
      channelId: string;
      channel: string;
      messageIds: string[];
      summaries: string[];
      bulk: boolean;
    }
  | {
      op: "create_giveaway";
      channelId: string;
      channel: string;
      prize: string;
      description?: string;
      winners: number;
      ends: string;
      role?: { id: string; name: string };
      memberDays: number;
    }
  | { op: "end_giveaway" | "delete_giveaway"; id: string; prize: string }
  | { op: "reroll_giveaway"; id: string; prize: string; user: string; name: string }
  | { op: "create_poll"; channelId: string; channel: string; body: ApiBody }
  | { op: "end_poll"; channelId: string; messageId: string; question: string }
  | { op: "set_level"; user: string; name: string; from: number; level: number }
  | { op: "delete_levels" }
  | { op: "pin_message" | "unpin_message"; channelId: string; messageId: string; summary: string }
  | { op: "create_emoji"; name: string; image: string; roles: RoleRef[] }
  | { op: "update_emoji"; emojiId: string; name: string; body: ApiBody; roles?: RoleRef[] }
  | { op: "delete_emoji"; emojiId: string; name: string }
  | { op: "create_sticker"; name: string; description: string; tags: string; image: string }
  | { op: "update_sticker"; stickerId: string; name: string; body: ApiBody }
  | { op: "delete_sticker"; stickerId: string; name: string }
  | { op: "create_sound"; name: string; sound: string; volume: number; emoji: string | null }
  | { op: "update_sound"; soundId: string; name: string; body: ApiBody }
  | { op: "delete_sound"; soundId: string; name: string }
  | { op: "update_widget"; enabled?: boolean; channel?: ChannelRef | null }
  | {
      op: "create_automod";
      name: string;
      body: ApiBody;
      actions: AutoModActionPlan[];
      exemptRoles: RoleRef[];
      exemptChannels: ChannelRef[];
    }
  | {
      op: "update_automod";
      ruleId: string;
      name: string;
      body: ApiBody;
      actions: AutoModActionPlan[];
      exemptRoles: RoleRef[];
      exemptChannels: ChannelRef[];
    }
  | { op: "delete_automod"; ruleId: string; name: string }
  | {
      op: "update_welcome_screen";
      enabled: boolean;
      description: string | null;
      channels: { channel: ChannelRef; description: string; emoji: string | null }[];
    }
  | {
      op: "update_onboarding";
      enabled: boolean;
      mode: number;
      defaultChannels: ChannelRef[];
      prompts: OnboardingPromptPlan[];
    }
  | { op: "set_approval_mode"; mode: import("@cordpilot/db").ApprovalMode; from: import("@cordpilot/db").ApprovalMode }
  | import("../staff/schema").CaseStep
  | import("../security/lock").Lock
  | { op: "trap_notice"; channelId: string }
  | { op: "publish"; channelId: string; summary: string }
  | { op: "assign_ticket"; number: number; from: string | null; to: string | null }
  | { op: "review_member"; id: string; user: string; approve: boolean }
  | { op: "post_panel"; panelKey: string; channelId: string; body: ApiBody }
  | { op: "update_panel"; panelKey: string; channelId: string; messageId: string; body: ApiBody }
  | { op: "delete_panel_message"; panelKey: string; channelId: string; messageId: string }
  | { op: "set_module_config"; module: string; config: unknown; summary: string[] };

export interface Issue {
  level: "error" | "warning";
  message: string;
}

export interface Plan {
  guildId: string;
  steps: Step[];
  issues: Issue[];
  /** Steps contain texts in this language, so the plan has to be rebuilt in it to compare them. */
  lang?: Lang;
}

export function hasErrors(plan: Plan): boolean {
  return plan.issues.some((i) => i.level === "error");
}
