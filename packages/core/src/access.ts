import { t } from "./i18n";
import { DiscordAPIError, REST } from "@discordjs/rest";
import type { Db } from "@cordpilot/db";
import {
  PermissionFlagsBits,
  RESTJSONErrorCodes,
  Routes,
  type RESTGetAPICurrentUserGuildsResult,
} from "discord-api-types/v10";
import { has } from "./permissions";
import { revalidating } from "./util";
import { fetchSnapshot, fetchAccessSnapshot, type AccessSnapshot } from "./snapshot";

export interface Ctx {
  db: Omit<Db, "$client">;
  rest: REST;
}

export interface UserGuild {
  id: string;
  name: string;
  owner: boolean;
  permissions: string;
}

export interface Actor {
  userId: string | null;
  source: "mcp" | "dashboard" | "slash";
  userGuilds?: () => Promise<UserGuild[]>;
  fresh?: boolean;
}

export const LOCAL_ACTOR: Actor = { userId: null, source: "mcp" };

export class AccessDenied extends Error {}

export function createRest(token = process.env.DISCORD_TOKEN): REST {
  if (!token) throw new Error(t("DISCORD_TOKEN is not set"));
  return new REST({ version: "10" }).setToken(token);
}

const canManageGuild = (perms: bigint) =>
  has(perms, PermissionFlagsBits.ManageGuild) || has(perms, PermissionFlagsBits.Administrator);

const botGuilds = new WeakMap<REST, ReturnType<typeof revalidating<{ id: string; name: string; icon?: string }[]>>>();
function listBotGuilds(rest: REST, fresh = false) {
  let cache = botGuilds.get(rest);
  if (!cache) {
    cache = revalidating(30_000, 600_000, 1);
    botGuilds.set(rest, cache);
  }
  return cache("", () => fetchBotGuilds(rest), fresh ? 0 : undefined);
}
async function fetchBotGuilds(rest: REST) {
  const out: { id: string; name: string; icon?: string }[] = [];
  for (let after: string | undefined; ;) {
    const query = new URLSearchParams({ limit: "200", ...(after ? { after } : {}) });
    const page = (await rest.get(Routes.userGuilds(), { query })) as RESTGetAPICurrentUserGuildsResult;
    out.push(...page.map((g) => ({ id: g.id, name: g.name, ...(g.icon ? { icon: g.icon } : {}) })));
    if (page.length < 200) return out;
    after = page.at(-1)!.id;
  }
}

export async function listGuilds(ctx: Ctx, actor: Actor) {
  if (!actor.userGuilds && (actor.userId !== null || actor.source !== "mcp"))
    throw new AccessDenied(t("Could not get the servers"));
  if (!actor.userGuilds) return listBotGuilds(ctx.rest);
  const [botGuilds, userGuilds] = await Promise.all([listBotGuilds(ctx.rest, actor.fresh), actor.userGuilds()]);
  const manageable = new Set(
    userGuilds.filter((g) => g.owner || canManageGuild(BigInt(g.permissions))).map((g) => g.id),
  );
  return botGuilds.filter((g) => manageable.has(g.id));
}

export const loadSnapshot = (ctx: Ctx, actor: Actor, guildId: string) => authorized(ctx, actor, guildId, fetchSnapshot);
export const loadAccess = (ctx: Ctx, actor: Actor, guildId: string) =>
  authorized(ctx, actor, guildId, fetchAccessSnapshot);

const READ_FRESH_MS = 15_000;
const READ_STALE_MS = 120_000;
const FRESH_MS = 1_000;
const recentAccess = new WeakMap<REST, ReturnType<typeof revalidating<AccessSnapshot>>>();

export function readAccess(ctx: Ctx, actor: Actor, guildId: string) {
  if (actor.source !== "dashboard" || !actor.userId) return loadAccess(ctx, actor, guildId);
  let recent = recentAccess.get(ctx.rest);
  if (!recent) {
    recent = revalidating<AccessSnapshot>(READ_FRESH_MS, READ_STALE_MS);
    recentAccess.set(ctx.rest, recent);
  }
  return recent(
    JSON.stringify([guildId, actor.userId]),
    () => loadAccess(ctx, actor, guildId),
    actor.fresh ? FRESH_MS : READ_FRESH_MS,
  );
}

async function authorized<T extends AccessSnapshot>(
  ctx: Ctx,
  actor: Actor,
  guildId: string,
  fetch: (rest: REST, guild: string, user?: string) => Promise<T>,
) {
  if (!actor.userId && (actor.source !== "mcp" || actor.userId !== null)) throw new AccessDenied(t("Sign in first"));
  let snap: T;
  try {
    snap = await fetch(ctx.rest, guildId, actor.userId ?? undefined);
  } catch (e) {
    const notJoined: number[] = [RESTJSONErrorCodes.UnknownGuild, RESTJSONErrorCodes.MissingAccess];
    if (e instanceof DiscordAPIError && notJoined.includes(Number(e.code)))
      throw new AccessDenied(t("The bot is not in this server"));
    throw e;
  }
  if (snap.actor === null || (actor.userId && snap.actor?.userId !== actor.userId))
    throw new AccessDenied(t("You are not a member of this server"));
  if (snap.actor && !canManageGuild(BigInt(snap.actor.permissions)))
    throw new AccessDenied(t("You need the Manage Server permission in this server"));
  return snap;
}

export function requireAdmin(snap: AccessSnapshot) {
  if (snap.actor === null || (snap.actor && !has(BigInt(snap.actor.permissions), PermissionFlagsBits.Administrator)))
    throw new AccessDenied(t("You need the Administrator permission"));
}
