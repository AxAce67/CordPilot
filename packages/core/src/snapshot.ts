import type { REST } from "@discordjs/rest";
import {
  ChannelType,
  PermissionFlagsBits,
  Routes,
  type APIGuild,
  type APIGuildChannel,
  type APIGuildMember,
  type APIRole,
  type APIUser,
  type GuildChannelType,
} from "discord-api-types/v10";
import { ALL_PERMISSIONS, has } from "./permissions";

export interface Snapshot {
  guild: { id: string; name: string; ownerId: string };
  bot: {
    userId: string;
    permissions: string;
    topRole: { id: string; position: number } | null;
  };
  roles: SnapRole[];
  channels: SnapChannel[];
}

export interface SnapRole {
  id: string;
  name: string;
  color: number;
  hoist: boolean;
  mentionable: boolean;
  permissions: string;
  position: number;
  managed: boolean;
}

export interface SnapOverwrite {
  id: string;
  type: 0 | 1;
  allow: string;
  deny: string;
}

export interface SnapChannel {
  id: string;
  name: string;
  type: number;
  parentId: string | null;
  position: number;
  topic?: string | null;
  nsfw?: boolean;
  rateLimitPerUser?: number;
  overwrites: SnapOverwrite[];
}

export async function fetchSnapshot(rest: REST, guildId: string): Promise<Snapshot> {
  const [guild, roles, channels, me] = await Promise.all([
    rest.get(Routes.guild(guildId)) as Promise<APIGuild>,
    rest.get(Routes.guildRoles(guildId)) as Promise<APIRole[]>,
    rest.get(Routes.guildChannels(guildId)) as Promise<APIGuildChannel<GuildChannelType>[]>,
    rest.get(Routes.user("@me")) as Promise<APIUser>,
  ]);
  const member = (await rest.get(Routes.guildMember(guildId, me.id))) as APIGuildMember;

  const snapRoles: SnapRole[] = roles.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    hoist: r.hoist,
    mentionable: r.mentionable,
    permissions: r.permissions,
    position: r.position,
    managed: r.managed,
  }));

  return {
    guild: { id: guild.id, name: guild.name, ownerId: guild.owner_id },
    bot: computeBotInfo(guild, snapRoles, me.id, member.roles),
    roles: snapRoles,
    channels: channels.map(toSnapChannel),
  };
}

function computeBotInfo(
  guild: APIGuild,
  roles: SnapRole[],
  userId: string,
  memberRoleIds: string[],
): Snapshot["bot"] {
  const everyone = roles.find((r) => r.id === guild.id);
  let perms = BigInt(everyone?.permissions ?? "0");
  let top: SnapRole | undefined;
  for (const id of memberRoleIds) {
    const role = roles.find((r) => r.id === id);
    if (!role) continue;
    perms |= BigInt(role.permissions);
    if (!top || compareRoles(role, top) > 0) top = role;
  }
  if (guild.owner_id === userId || has(perms, PermissionFlagsBits.Administrator)) perms = ALL_PERMISSIONS;
  return { userId, permissions: perms.toString(), topRole: top ? { id: top.id, position: top.position } : null };
}

function toSnapChannel(c: APIGuildChannel<GuildChannelType>): SnapChannel {
  const extra = c as APIGuildChannel<GuildChannelType> & {
    topic?: string | null;
    nsfw?: boolean;
    rate_limit_per_user?: number;
    position?: number;
  };
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    parentId: c.parent_id ?? null,
    position: extra.position ?? 0,
    topic: extra.topic,
    nsfw: extra.nsfw,
    rateLimitPerUser: extra.rate_limit_per_user,
    overwrites: (c.permission_overwrites ?? []).map((o) => ({
      id: o.id,
      type: o.type === 1 ? 1 : 0,
      allow: o.allow,
      deny: o.deny,
    })),
  };
}

export const CHANNEL_KIND_TO_TYPE = {
  text: ChannelType.GuildText,
  voice: ChannelType.GuildVoice,
  announcement: ChannelType.GuildAnnouncement,
  forum: ChannelType.GuildForum,
  stage: ChannelType.GuildStageVoice,
} as const;

export const CHANNEL_TYPE_TO_KIND: Record<number, keyof typeof CHANNEL_KIND_TO_TYPE> = {
  [ChannelType.GuildText]: "text",
  [ChannelType.GuildVoice]: "voice",
  [ChannelType.GuildAnnouncement]: "announcement",
  [ChannelType.GuildForum]: "forum",
  [ChannelType.GuildStageVoice]: "stage",
};

// Discord breaks position ties by ID: the older role (smaller snowflake) ranks higher.
export function compareRoles(a: Pick<SnapRole, "id" | "position">, b: Pick<SnapRole, "id" | "position">): number {
  if (a.position !== b.position) return a.position - b.position;
  const ai = BigInt(a.id);
  const bi = BigInt(b.id);
  return ai === bi ? 0 : ai < bi ? 1 : -1;
}
