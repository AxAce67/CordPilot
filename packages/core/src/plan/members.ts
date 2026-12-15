import { t, type Key } from "../i18n";
import { PermissionFlagsBits } from "discord-api-types/v10";
import { z } from "zod";
import { has } from "../permissions";
import type { Snapshot } from "../snapshot";
import { PlanContext } from "./context";
import type { Plan, Step } from "./types";

const UserId = z
  .string()
  .regex(/^\d{17,20}$/)
  .describe("Discord user ID (use find_members to look it up)");

export const MemberSelectorSchema = z
  .object({
    hasRole: z.array(z.string()).optional().describe("Has any of these roles (names or IDs)"),
    lacksRole: z.array(z.string()).optional().describe("Has none of these roles"),
    noRoles: z.boolean().optional().describe("Has no roles at all"),
    joinedBefore: z.string().datetime({ offset: true }).optional(),
    joinedAfter: z.string().datetime({ offset: true }).optional(),
    includeBots: z.boolean().default(false),
  })
  .describe("Select members by conditions instead of `user` (needs the Server Members Intent)");
export type MemberSelector = z.infer<typeof MemberSelectorSchema>;
const Target = { user: UserId.optional(), select: MemberSelectorSchema.optional() };
const Reason = z.string().max(400).optional().describe("Shown in the audit log");

const MemberActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_roles"),
    ...Target,
    roles: z.array(z.string()).min(1).describe("Role names or IDs"),
    reason: Reason,
  }),
  z.object({
    action: z.literal("remove_roles"),
    ...Target,
    roles: z.array(z.string()).min(1).describe("Role names or IDs"),
    reason: Reason,
  }),
  z.object({
    action: z.literal("set_nickname"),
    user: UserId,
    nickname: z.string().max(32).nullable().describe("null = reset"),
    reason: Reason,
  }),
  z.object({
    action: z.literal("timeout"),
    ...Target,
    minutes: z.number().int().min(1).max(40320).describe("Up to 28 days"),
    reason: Reason,
  }),
  z.object({ action: z.literal("remove_timeout"), user: UserId, reason: Reason }),
  z.object({ action: z.literal("kick"), ...Target, reason: Reason }),
  z.object({
    action: z.literal("ban"),
    ...Target,
    deleteMessageHours: z
      .number()
      .int()
      .min(0)
      .max(168)
      .default(0)
      .describe("Delete their messages from the last N hours"),
    reason: Reason,
  }),
  z.object({ action: z.literal("unban"), user: UserId, reason: Reason }),
  z.object({
    action: z.literal("voice"),
    user: UserId,
    mute: z.boolean().optional(),
    deafen: z.boolean().optional(),
    reason: Reason,
  }),
  z.object({
    action: z.literal("move_voice"),
    user: UserId,
    channel: z.string().nullable().describe("Voice channel name or ID, null = disconnect"),
    reason: Reason,
  }),
  z.object({
    action: z.literal("prune"),
    days: z.number().int().min(1).max(30).describe("Kick members inactive for this many days who have no roles"),
    includeRoles: z.array(z.string()).default([]).describe("Also prune members whose only roles are these"),
    reason: Reason,
  }),
]);
export const MemberActionsSchema = z.array(MemberActionSchema).min(1).max(5000);
export type MemberAction = z.infer<typeof MemberActionSchema>;

export interface TargetMember {
  userId: string;
  username: string;
  member: { roles: string[]; nick: string | null; timedOutUntil: string | null } | null;
  banned: boolean;
}

const REQUIRED: Record<Exclude<MemberAction["action"], "prune">, [bigint, Key]> = {
  add_roles: [PermissionFlagsBits.ManageRoles, "Manage Roles (ManageRoles)"],
  remove_roles: [PermissionFlagsBits.ManageRoles, "Manage Roles (ManageRoles)"],
  set_nickname: [PermissionFlagsBits.ManageNicknames, "Manage Nicknames (ManageNicknames)"],
  timeout: [PermissionFlagsBits.ModerateMembers, "Timeout Members (ModerateMembers)"],
  remove_timeout: [PermissionFlagsBits.ModerateMembers, "Timeout Members (ModerateMembers)"],
  kick: [PermissionFlagsBits.KickMembers, "Kick Members (KickMembers)"],
  ban: [PermissionFlagsBits.BanMembers, "Ban Members (BanMembers)"],
  unban: [PermissionFlagsBits.BanMembers, "Ban Members (BanMembers)"],
  voice: [PermissionFlagsBits.MuteMembers, "Mute Members (MuteMembers)"],
  move_voice: [PermissionFlagsBits.MoveMembers, "Move Members (MoveMembers)"],
};

export function buildMemberPlan(
  snap: Snapshot,
  targets: Map<string, TargetMember>,
  actions: MemberAction[],
  pruneCounts: Map<number, number> = new Map(),
): Plan {
  const ctx = new PlanContext(snap);
  const steps: Step[] = [];
  const required = new Map<bigint, Key>();

  for (const a of actions) {
    if (a.action === "prune") {
      required.set(PermissionFlagsBits.KickMembers, "Kick Members (KickMembers)");
      const roles = a.includeRoles.flatMap((ref) => {
        const role = snap.roles.find((r) => r.id === ref || r.name === ref);
        if (!role) ctx.error(t('The role "{ref}" was not found', { ref }));
        return role ? [role.id] : [];
      });
      const count = pruneCounts.get(a.days) ?? 0;
      if (count === 0)
        ctx.warn(t("Nobody has been inactive for {days} days or more, so this is skipped", { days: a.days }));
      else steps.push({ op: "prune_members", days: a.days, roles, count, reason: a.reason });
      continue;
    }
    if (!a.user) {
      ctx.error(t("Set either user or select"));
      continue;
    }
    const target = targets.get(a.user)!;
    const user = `${target.username} (${target.userId})`;
    const reason = a.reason;
    required.set(...REQUIRED[a.action as keyof typeof REQUIRED]);
    if (a.action === "voice" && a.deafen !== undefined)
      required.set(PermissionFlagsBits.DeafenMembers, "Deafen Members (DeafenMembers)");

    if (a.action === "unban") {
      if (!target.banned) ctx.warn(t("{user} is not banned, so this is skipped", { user }));
      else steps.push({ op: "unban_member", userId: target.userId, user, reason });
      continue;
    }
    if (!target.member) {
      if (a.action === "ban")
        steps.push({
          op: "ban_member",
          userId: target.userId,
          user,
          deleteMessageSeconds: a.deleteMessageHours * 3600,
          reason,
        });
      else ctx.error(t("{user} is not a member of this server", { user }));
      continue;
    }
    const m = target.member;

    if (a.action === "add_roles" || a.action === "remove_roles") {
      for (const ref of a.roles) {
        const byId = snap.roles.filter((r) => r.id === ref);
        const role = ctx.unique(
          byId.length ? byId : snap.roles.filter((r) => r.name === ref),
          t('Role "{ref}"', { ref }),
        );
        if (role === undefined) ctx.error(t('The role "{ref}" was not found', { ref }));
        if (!role) continue;
        const blocker = ctx.whoCannotManage(role);
        if (role.id === snap.guild.id || role.managed)
          ctx.error(t('The role "{name}" can\'t be given to or removed from members', { name: role.name }));
        else if (blocker)
          ctx.error(
            t('The role "{name}" is at or above the highest role of {who}, so it can\'t be given or removed', {
              name: role.name,
              who: blocker,
            }),
          );
        const adding = a.action === "add_roles";
        if (m.roles.includes(role.id) === adding) continue;
        steps.push({
          op: adding ? "add_member_role" : "remove_member_role",
          userId: target.userId,
          user,
          roleId: role.id,
          role: role.name,
          reason,
        });
      }
      continue;
    }

    if (a.action !== "voice" && a.action !== "move_voice") {
      const blocker = ctx.whoCannotModerate(target.userId, m.roles);
      if (blocker) {
        ctx.error(
          target.userId === snap.guild.ownerId
            ? t("{user} owns the server, so nothing can be done to them", { user })
            : t("{user} has a role at or above the highest role of {who}, so nothing can be done to them", {
                user,
                who: blocker,
              }),
        );
        continue;
      }
    }

    switch (a.action) {
      case "set_nickname":
        if ((m.nick ?? null) !== a.nickname)
          steps.push({ op: "update_member", userId: target.userId, user, body: { nick: a.nickname }, reason });
        break;
      case "timeout": {
        const perms = snap.roles
          .filter((r) => m.roles.includes(r.id) || r.id === snap.guild.id)
          .reduce((acc, r) => acc | BigInt(r.permissions), 0n);
        if (has(perms, PermissionFlagsBits.Administrator))
          ctx.error(t("{user} is an administrator, so they can't be timed out", { user }));
        else
          steps.push({ op: "update_member", userId: target.userId, user, body: {}, timeoutMinutes: a.minutes, reason });
        break;
      }
      case "remove_timeout":
        if (m.timedOutUntil && Date.parse(m.timedOutUntil) > Date.now())
          steps.push({ op: "update_member", userId: target.userId, user, body: {}, timeoutMinutes: null, reason });
        else ctx.warn(t("{user} is not timed out, so this is skipped", { user }));
        break;
      case "kick":
        steps.push({ op: "kick_member", userId: target.userId, user, reason });
        break;
      case "ban":
        steps.push({
          op: "ban_member",
          userId: target.userId,
          user,
          deleteMessageSeconds: a.deleteMessageHours * 3600,
          reason,
        });
        break;
      case "voice":
        steps.push({
          op: "update_member",
          userId: target.userId,
          user,
          body: {
            ...(a.mute !== undefined ? { mute: a.mute } : {}),
            ...(a.deafen !== undefined ? { deaf: a.deafen } : {}),
          },
          reason,
        });
        break;
      case "move_voice": {
        if (a.channel === null) {
          steps.push({ op: "update_member", userId: target.userId, user, body: { channel_id: null }, reason });
          break;
        }
        const byId = snap.channels.filter((c) => c.id === a.channel);
        const channel = ctx.unique(
          (byId.length ? byId : snap.channels.filter((c) => c.name === a.channel)).filter(
            (c) => c.type === 2 || c.type === 13,
          ),
          t('Voice channel "{channel}"', { channel: a.channel }),
        );
        if (channel === undefined) ctx.error(t('The voice channel "{channel}" was not found', { channel: a.channel }));
        if (channel)
          steps.push({ op: "update_member", userId: target.userId, user, body: { channel_id: channel.id }, reason });
        break;
      }
    }
  }

  for (const [flag, name] of required) ctx.requirePermission(flag, name);
  return { guildId: snap.guild.id, steps, issues: ctx.issues };
}
