import { t } from "./i18n";
import { ChannelType, PermissionFlagsBits } from "discord-api-types/v10";
import { ALL_PERMISSIONS, fromBits, has } from "./permissions";
import type { SnapChannel, AccessSnapshot } from "./snapshot";

export interface Subject {
  userId?: string;
  roleIds: string[];
}

function base(snap: AccessSnapshot, subject: Subject): { perms: bigint; admin: boolean } {
  let perms = 0n;
  for (const r of snap.roles)
    if (r.id === snap.guild.id || subject.roleIds.includes(r.id)) perms |= BigInt(r.permissions);
  const admin = subject.userId === snap.guild.ownerId || has(perms, PermissionFlagsBits.Administrator);
  return { perms: admin ? ALL_PERMISSIONS : perms, admin };
}

export const guildPermissions = (snap: AccessSnapshot, subject: Subject) => base(snap, subject).perms;

// Discord's order: @everyone overwrite, then all role overwrites together, then the member overwrite; deny before allow at each level.
export function channelPermissions(snap: AccessSnapshot, subject: Subject, channel: SnapChannel): bigint {
  const start = base(snap, subject);
  if (start.admin) return ALL_PERMISSIONS;
  let perms = start.perms;
  const apply = (allow: bigint, deny: bigint) => (perms = (perms & ~deny) | allow);
  const everyone = channel.overwrites.find((o) => o.id === snap.guild.id);
  if (everyone) apply(BigInt(everyone.allow), BigInt(everyone.deny));
  let allow = 0n;
  let deny = 0n;
  for (const o of channel.overwrites)
    if (o.type === 0 && o.id !== snap.guild.id && subject.roleIds.includes(o.id)) {
      allow |= BigInt(o.allow);
      deny |= BigInt(o.deny);
    }
  apply(allow, deny);
  const member = subject.userId && channel.overwrites.find((o) => o.type === 1 && o.id === subject.userId);
  if (member) apply(BigInt(member.allow), BigInt(member.deny));
  if (!has(perms, PermissionFlagsBits.ViewChannel)) return 0n;
  if (
    channel.type === ChannelType.GuildText ||
    channel.type === ChannelType.GuildAnnouncement ||
    channel.type === ChannelType.GuildForum
  ) {
    if (!has(perms, PermissionFlagsBits.SendMessages))
      perms &= ~(
        PermissionFlagsBits.MentionEveryone |
        PermissionFlagsBits.SendTTSMessages |
        PermissionFlagsBits.AttachFiles |
        PermissionFlagsBits.EmbedLinks
      );
  }
  if (
    (channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice) &&
    !has(perms, PermissionFlagsBits.Connect)
  )
    perms &= ~(
      PermissionFlagsBits.Speak |
      PermissionFlagsBits.Stream |
      PermissionFlagsBits.UseVAD |
      PermissionFlagsBits.PrioritySpeaker |
      PermissionFlagsBits.MuteMembers |
      PermissionFlagsBits.DeafenMembers |
      PermissionFlagsBits.MoveMembers
    );
  return perms;
}

export interface ChannelAccess {
  channel: string;
  everyone: boolean;
  roles: string[];
  administratorRoles: string[];
  members: string[];
  note?: string;
}

export const isAdministratorRole = (snap: AccessSnapshot, roleId: string) =>
  has(BigInt(snap.roles.find((r) => r.id === roleId)?.permissions ?? "0"), PermissionFlagsBits.Administrator);

export function whoCan(snap: AccessSnapshot, channel: SnapChannel, flag: bigint): ChannelAccess {
  const roleName = new Map(snap.roles.map((r) => [r.id, r.name]));
  const everyone = has(channelPermissions(snap, { roleIds: [] }, channel), flag);
  const granted = snap.roles.filter(
    (r) => r.id !== snap.guild.id && has(channelPermissions(snap, { roleIds: [r.id] }, channel), flag),
  );
  const roles = granted.filter((r) => !isAdministratorRole(snap, r.id)).map((r) => r.name);
  const administratorRoles = granted.filter((r) => isAdministratorRole(snap, r.id)).map((r) => r.name);
  const members = channel.overwrites
    .filter((o) => o.type === 1 && has(BigInt(o.allow), flag))
    .map((o) => `member:${o.id}`);
  const deniedRoles = channel.overwrites
    .filter((o) => o.type === 0 && o.id !== snap.guild.id && has(BigInt(o.deny), flag))
    .map((o) => roleName.get(o.id) ?? o.id);
  return {
    channel: channel.name,
    everyone,
    roles: everyone ? [] : roles,
    administratorRoles: everyone ? [] : administratorRoles,
    members,
    ...(deniedRoles.length
      ? {
          note: t("These roles are denied by overwrites, but members can use it if another role allows it: {roles}", {
            roles: deniedRoles.join(", "),
          }),
        }
      : {}),
  };
}

export const describePermissions = (bits: bigint) =>
  bits === ALL_PERMISSIONS ? [t("Administrator (all permissions)")] : fromBits(bits);

export function canUseChannel(snap: AccessSnapshot, id: string, flags = 0n) {
  const channel = snap.channels.find((ch) => ch.id === id);
  if (!channel || snap.actor === null) return false;
  const required = flags | PermissionFlagsBits.ViewChannel;
  return [snap.bot, ...(snap.actor ? [snap.actor] : [])].every(
    (p) =>
      has(BigInt(p.permissions), PermissionFlagsBits.Administrator) ||
      has(channelPermissions(snap, { userId: p.userId, roleIds: p.roleIds ?? [] }, channel), required),
  );
}
