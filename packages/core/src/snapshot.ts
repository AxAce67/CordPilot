import { DiscordAPIError, type REST } from "@discordjs/rest";
import {
  ChannelType,
  PermissionFlagsBits,
  RESTJSONErrorCodes,
  Routes,
  type APIAutoModerationRule,
  type APIEmoji,
  type APIGuild,
  type APIGuildOnboarding,
  type APIGuildWelcomeScreen,
  type APIGuildChannel,
  type APIGuildMember,
  type APIRole,
  type APISoundboardSound,
  type APISticker,
  type APIGuildWidgetSettings,
  type APIUser,
  type GuildChannelType,
} from "discord-api-types/v10";
import { CHANNEL_API_KEYS, type RawChannel } from "./channel-attrs";
import { GUILD_API_KEYS } from "./guild-attrs";
import { ALL_PERMISSIONS, has } from "./permissions";

export interface Principal {
  roleIds?: string[];
  userId: string;
  permissions: string;
  topRole: { id: string; position: number } | null;
}

export interface Snapshot {
  guild: { id: string; name: string; ownerId: string; features: string[]; raw: Record<string, unknown> };
  bot: Principal;
  /** undefined = no actor requested (local mode), null = actor is not a member. */
  actor?: Principal | null;
  roles: SnapRole[];
  channels: SnapChannel[];
  emojis: SnapEmoji[];
  stickers: SnapSticker[];
  /** null when the bot cannot read AutoMod rules (needs Manage Server). */
  automod: APIAutoModerationRule[] | null;
  /** null unless the server is a Community server. */
  welcomeScreen: APIGuildWelcomeScreen | null;
  onboarding: APIGuildOnboarding | null;
  sounds: SnapSound[];
  widget: { enabled: boolean; channelId: string | null };
}

interface SnapSound {
  id: string;
  name: string;
  volume: number;
  emoji: string | null;
}

interface SnapEmoji {
  id: string;
  name: string;
  roles: string[];
  animated: boolean;
  managed: boolean;
}

interface SnapSticker {
  id: string;
  name: string;
  description: string;
  tags: string;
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
  unicodeEmoji: string | null;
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
  raw: RawChannel;
  overwrites: SnapOverwrite[];
}

export type AccessSnapshot = Pick<Snapshot, "guild" | "roles" | "channels" | "bot" | "actor">;

const botIds = new WeakMap<REST, Promise<string>>();

function botId(rest: REST) {
  let id = botIds.get(rest);
  if (!id) {
    id = (rest.get(Routes.user("@me")) as Promise<APIUser>).then((me) => me.id);
    id.catch(() => botIds.delete(rest));
    botIds.set(rest, id);
  }
  return id;
}

export async function fetchAccessSnapshot(rest: REST, guildId: string, actorUserId?: string): Promise<AccessSnapshot> {
  const bot = botId(rest).then(async (id) => ({
    id,
    member: (await rest.get(Routes.guildMember(guildId, id))) as APIGuildMember,
  }));
  const [guild, roles, channels, me, actorMember] = await Promise.all([
    rest.get(Routes.guild(guildId)) as Promise<APIGuild>,
    rest.get(Routes.guildRoles(guildId)) as Promise<APIRole[]>,
    rest.get(Routes.guildChannels(guildId)) as Promise<APIGuildChannel<GuildChannelType>[]>,
    bot,
    actorUserId ? fetchMember(rest, guildId, actorUserId) : undefined,
  ]);
  const snapRoles: SnapRole[] = roles.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    hoist: r.hoist,
    mentionable: r.mentionable,
    permissions: r.permissions,
    position: r.position,
    managed: r.managed,
    unicodeEmoji: r.unicode_emoji ?? null,
  }));
  const principal = (userId: string, member: APIGuildMember) =>
    computePrincipal(guild, snapRoles, userId, member.roles);

  return {
    guild: {
      id: guild.id,
      name: guild.name,
      ownerId: guild.owner_id,
      features: guild.features,
      raw: Object.fromEntries(GUILD_API_KEYS.map((k) => [k, (guild as unknown as Record<string, unknown>)[k] ?? null])),
    },
    bot: principal(me.id, me.member),
    ...(actorUserId ? { actor: actorMember ? principal(actorUserId, actorMember) : null } : {}),
    roles: snapRoles,
    channels: channels.map(toSnapChannel),
  };
}

export function fetchAutoMod(rest: REST, guildId: string) {
  return (rest.get(Routes.guildAutoModerationRules(guildId)) as Promise<APIAutoModerationRule[]>).catch((e) => {
    if (e instanceof DiscordAPIError && e.code === RESTJSONErrorCodes.MissingPermissions) return null;
    throw e;
  });
}

export async function fetchSnapshot(rest: REST, guildId: string, actorUserId?: string): Promise<Snapshot> {
  const [access, emojis, stickers, automod, sounds, widget] = await Promise.all([
    fetchAccessSnapshot(rest, guildId, actorUserId),
    rest.get(Routes.guildEmojis(guildId)) as Promise<APIEmoji[]>,
    rest.get(Routes.guildStickers(guildId)) as Promise<APISticker[]>,
    fetchAutoMod(rest, guildId),
    rest.get(Routes.guildSoundboardSounds(guildId)) as Promise<{ items: APISoundboardSound[] }>,
    rest.get(Routes.guildWidgetSettings(guildId)) as Promise<APIGuildWidgetSettings>,
  ]);

  const community = access.guild.features.includes("COMMUNITY");
  const [welcomeScreen, onboarding] = community
    ? await Promise.all([
        (rest.get(Routes.guildWelcomeScreen(guildId)) as Promise<APIGuildWelcomeScreen>).catch((e) => {
          if (e instanceof DiscordAPIError && e.code === RESTJSONErrorCodes.UnknownGuildWelcomeScreen)
            return { description: null, welcome_channels: [] };
          throw e;
        }),
        rest.get(Routes.guildOnboarding(guildId)) as Promise<APIGuildOnboarding>,
      ])
    : [null, null];

  return {
    ...access,
    emojis: emojis.map((e) => ({
      id: e.id!,
      name: e.name!,
      roles: e.roles ?? [],
      animated: e.animated ?? false,
      managed: e.managed ?? false,
    })),
    stickers: stickers.map((st) => ({ id: st.id, name: st.name, description: st.description ?? "", tags: st.tags })),
    automod,
    welcomeScreen,
    onboarding,
    sounds: sounds.items.map((x) => ({ id: x.sound_id, name: x.name, volume: x.volume, emoji: x.emoji_name })),
    widget: { enabled: widget.enabled, channelId: widget.channel_id },
  };
}

async function fetchMember(rest: REST, guildId: string, userId: string): Promise<APIGuildMember | null> {
  try {
    return (await rest.get(Routes.guildMember(guildId, userId))) as APIGuildMember;
  } catch (e) {
    if (e instanceof DiscordAPIError && e.code === RESTJSONErrorCodes.UnknownMember) return null;
    throw e;
  }
}

function computePrincipal(guild: APIGuild, roles: SnapRole[], userId: string, memberRoleIds: string[]): Principal {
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
  return {
    roleIds: memberRoleIds,
    userId,
    permissions: perms.toString(),
    topRole: top ? { id: top.id, position: top.position } : null,
  };
}

function toSnapChannel(c: APIGuildChannel<GuildChannelType>): SnapChannel {
  const fields = c as unknown as Record<string, unknown>;
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    parentId: c.parent_id ?? null,
    position: Number(fields.position ?? 0),
    raw: Object.fromEntries(CHANNEL_API_KEYS.filter((k) => fields[k] !== undefined).map((k) => [k, fields[k]])),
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
