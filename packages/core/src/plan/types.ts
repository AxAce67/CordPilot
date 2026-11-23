export type OverwriteTarget =
  | { kind: "role"; id: string }
  | { kind: "newRole"; name: string }
  | { kind: "member"; id: string };

export interface OverwritePlan {
  target: OverwriteTarget;
  allow: string;
  deny: string;
}

export type ParentRef = { kind: "existing"; id: string } | { kind: "new"; name: string } | null;

export interface RoleFields {
  color?: number;
  hoist?: boolean;
  mentionable?: boolean;
  permissions?: string;
}

export interface ChannelFields {
  topic?: string;
  nsfw?: boolean;
  rateLimitPerUser?: number;
  overwrites?: OverwritePlan[];
}

export type Step =
  | ({ op: "create_role"; name: string } & RoleFields)
  | { op: "update_role"; roleId: string; name: string; changes: RoleFields & { name?: string } }
  | { op: "delete_role"; roleId: string; name: string }
  | ({ op: "create_channel"; name: string; type: number; parent: ParentRef } & ChannelFields)
  | {
      op: "update_channel";
      channelId: string;
      name: string;
      type: number;
      changes: ChannelFields & { parent?: ParentRef; name?: string };
    }
  | { op: "delete_channel"; channelId: string; name: string; type: number };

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
