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
  | { op: "add_member_role" | "remove_member_role"; userId: string; user: string; roleId: string; role: string; reason?: string }
  | { op: "update_member"; userId: string; user: string; body: ApiBody; timeoutMinutes?: number | null; reason?: string }
  | { op: "kick_member" | "unban_member"; userId: string; user: string; reason?: string }
  | { op: "ban_member"; userId: string; user: string; deleteMessageSeconds: number; reason?: string };

export interface Issue {
  level: "error" | "warning";
  message: string;
}

export interface Plan {
  guildId: string;
  steps: Step[];
  issues: Issue[];
}

export function hasErrors(plan: Plan): boolean {
  return plan.issues.some((i) => i.level === "error");
}
