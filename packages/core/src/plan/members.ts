import { PermissionFlagsBits } from "discord-api-types/v10";
import { z } from "zod";
import { has } from "../permissions";
import type { Snapshot } from "../snapshot";
import { PlanContext } from "./context";
import type { Plan, Step } from "./types";

const UserId = z.string().regex(/^\d{17,20}$/).describe("Discord user ID (use find_members to look it up)");
const Reason = z.string().max(400).optional().describe("Shown in the audit log");

export const MemberActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add_roles"), user: UserId, roles: z.array(z.string()).min(1).describe("Role names or IDs"), reason: Reason }),
  z.object({ action: z.literal("remove_roles"), user: UserId, roles: z.array(z.string()).min(1).describe("Role names or IDs"), reason: Reason }),
  z.object({ action: z.literal("set_nickname"), user: UserId, nickname: z.string().max(32).nullable().describe("null = reset"), reason: Reason }),
  z.object({ action: z.literal("timeout"), user: UserId, minutes: z.number().int().min(1).max(40320).describe("Up to 28 days"), reason: Reason }),
  z.object({ action: z.literal("remove_timeout"), user: UserId, reason: Reason }),
  z.object({ action: z.literal("kick"), user: UserId, reason: Reason }),
  z.object({
    action: z.literal("ban"),
    user: UserId,
    deleteMessageHours: z.number().int().min(0).max(168).default(0).describe("Delete their messages from the last N hours"),
    reason: Reason,
  }),
  z.object({ action: z.literal("unban"), user: UserId, reason: Reason }),
  z.object({ action: z.literal("voice"), user: UserId, mute: z.boolean().optional(), deafen: z.boolean().optional(), reason: Reason }),
  z.object({
    action: z.literal("move_voice"),
    user: UserId,
    channel: z.string().nullable().describe("Voice channel name or ID, null = disconnect"),
    reason: Reason,
  }),
]);
export const MemberActionsSchema = z.array(MemberActionSchema).min(1).max(50);
export type MemberAction = z.infer<typeof MemberActionSchema>;

export interface TargetMember {
  userId: string;
  username: string;
  member: { roles: string[]; nick: string | null; timedOutUntil: string | null } | null;
  banned: boolean;
}

const REQUIRED: Record<MemberAction["action"], [bigint, string]> = {
  add_roles: [PermissionFlagsBits.ManageRoles, "ロールの管理 (ManageRoles)"],
  remove_roles: [PermissionFlagsBits.ManageRoles, "ロールの管理 (ManageRoles)"],
  set_nickname: [PermissionFlagsBits.ManageNicknames, "ニックネームの管理 (ManageNicknames)"],
  timeout: [PermissionFlagsBits.ModerateMembers, "メンバーをタイムアウト (ModerateMembers)"],
  remove_timeout: [PermissionFlagsBits.ModerateMembers, "メンバーをタイムアウト (ModerateMembers)"],
  kick: [PermissionFlagsBits.KickMembers, "メンバーをキック (KickMembers)"],
  ban: [PermissionFlagsBits.BanMembers, "メンバーをBAN (BanMembers)"],
  unban: [PermissionFlagsBits.BanMembers, "メンバーをBAN (BanMembers)"],
  voice: [PermissionFlagsBits.MuteMembers, "メンバーをミュート (MuteMembers)"],
  move_voice: [PermissionFlagsBits.MoveMembers, "メンバーを移動 (MoveMembers)"],
};

export function buildMemberPlan(snap: Snapshot, targets: Map<string, TargetMember>, actions: MemberAction[]): Plan {
  const ctx = new PlanContext(snap);
  const steps: Step[] = [];
  const required = new Map<bigint, string>();

  for (const a of actions) {
    const t = targets.get(a.user)!;
    const user = `${t.username} (${t.userId})`;
    const reason = a.reason;
    required.set(...REQUIRED[a.action]);
    if (a.action === "voice" && a.deafen !== undefined) required.set(PermissionFlagsBits.DeafenMembers, "メンバーのスピーカーをミュート (DeafenMembers)");

    if (a.action === "unban") {
      if (!t.banned) ctx.warn(`${user}はBANされていないためスキップします`);
      else steps.push({ op: "unban_member", userId: t.userId, user, reason });
      continue;
    }
    if (!t.member) {
      if (a.action === "ban") steps.push({ op: "ban_member", userId: t.userId, user, deleteMessageSeconds: a.deleteMessageHours * 3600, reason });
      else ctx.error(`${user}はこのサーバーのメンバーではありません`);
      continue;
    }
    const m = t.member;

    if (a.action === "add_roles" || a.action === "remove_roles") {
      for (const ref of a.roles) {
        const byId = snap.roles.filter((r) => r.id === ref);
        const role = ctx.unique(byId.length ? byId : snap.roles.filter((r) => r.name === ref), `ロール「${ref}」`);
        if (role === undefined) ctx.error(`ロール「${ref}」が見つかりません`);
        if (!role) continue;
        const blocker = ctx.whoCannotManage(role);
        if (role.id === snap.guild.id || role.managed) ctx.error(`ロール「${role.name}」はメンバーに付け外しできません`);
        else if (blocker) ctx.error(`ロール「${role.name}」は${blocker}の最上位ロール以上の位置にあるため付け外しできません`);
        const adding = a.action === "add_roles";
        if (m.roles.includes(role.id) === adding) continue;
        steps.push({ op: adding ? "add_member_role" : "remove_member_role", userId: t.userId, user, roleId: role.id, role: role.name, reason });
      }
      continue;
    }

    if (a.action !== "voice" && a.action !== "move_voice") {
      const blocker = ctx.whoCannotModerate(t.userId, m.roles);
      if (blocker) {
        ctx.error(
          t.userId === snap.guild.ownerId
            ? `${user}はサーバーオーナーのため操作できません`
            : `${user}のロールが${blocker}の最上位ロール以上のため操作できません`,
        );
        continue;
      }
    }

    switch (a.action) {
      case "set_nickname":
        if ((m.nick ?? null) !== a.nickname) steps.push({ op: "update_member", userId: t.userId, user, body: { nick: a.nickname }, reason });
        break;
      case "timeout": {
        const perms = snap.roles.filter((r) => m.roles.includes(r.id) || r.id === snap.guild.id).reduce((acc, r) => acc | BigInt(r.permissions), 0n);
        if (has(perms, PermissionFlagsBits.Administrator)) ctx.error(`${user}は管理者のためタイムアウトできません`);
        else steps.push({ op: "update_member", userId: t.userId, user, body: {}, timeoutMinutes: a.minutes, reason });
        break;
      }
      case "remove_timeout":
        if (m.timedOutUntil && Date.parse(m.timedOutUntil) > Date.now())
          steps.push({ op: "update_member", userId: t.userId, user, body: {}, timeoutMinutes: null, reason });
        else ctx.warn(`${user}はタイムアウトされていないためスキップします`);
        break;
      case "kick":
        steps.push({ op: "kick_member", userId: t.userId, user, reason });
        break;
      case "ban":
        steps.push({ op: "ban_member", userId: t.userId, user, deleteMessageSeconds: a.deleteMessageHours * 3600, reason });
        break;
      case "voice":
        steps.push({
          op: "update_member",
          userId: t.userId,
          user,
          body: { ...(a.mute !== undefined ? { mute: a.mute } : {}), ...(a.deafen !== undefined ? { deaf: a.deafen } : {}) },
          reason,
        });
        break;
      case "move_voice": {
        if (a.channel === null) {
          steps.push({ op: "update_member", userId: t.userId, user, body: { channel_id: null }, reason });
          break;
        }
        const byId = snap.channels.filter((c) => c.id === a.channel);
        const target = ctx.unique(
          (byId.length ? byId : snap.channels.filter((c) => c.name === a.channel)).filter((c) => c.type === 2 || c.type === 13),
          `ボイスチャンネル「${a.channel}」`,
        );
        if (target === undefined) ctx.error(`ボイスチャンネル「${a.channel}」が見つかりません`);
        if (target) steps.push({ op: "update_member", userId: t.userId, user, body: { channel_id: target.id }, reason });
        break;
      }
    }
  }

  for (const [flag, name] of required) ctx.requirePermission(flag, name);
  return { guildId: snap.guild.id, steps, issues: ctx.issues };
}
