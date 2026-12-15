import { t } from "./i18n";
import { DiscordAPIError, type REST } from "@discordjs/rest";
import {
  PermissionFlagsBits,
  RESTJSONErrorCodes,
  Routes,
  type APIBan,
  type APIGuildMember,
} from "discord-api-types/v10";
import { has } from "./permissions";
import { PlanContext } from "./plan/context";
import type { MemberAction, MemberSelector, TargetMember } from "./plan";
import type { Snapshot } from "./snapshot";

export class IntentRequired extends Error {}

export async function fetchAllMembers(rest: REST, guildId: string): Promise<APIGuildMember[]> {
  const out: APIGuildMember[] = [];
  for (let after = "0"; ;) {
    const page = (await rest
      .get(Routes.guildMembers(guildId), { query: new URLSearchParams({ limit: "1000", after }) })
      .catch((e) => {
        if (e instanceof DiscordAPIError && e.code === RESTJSONErrorCodes.MissingAccess)
          throw new IntentRequired(
            t("Could not get the members. Turn on Server Members Intent in Developer Portal → Bot"),
          );
        throw e;
      })) as APIGuildMember[];
    out.push(...page);
    if (page.length < 1000) return out;
    after = page.at(-1)!.user.id;
  }
}

export async function fetchAllBans(rest: REST, guildId: string): Promise<APIBan[]> {
  const out: APIBan[] = [];
  for (let after = "0"; ;) {
    const page = (await rest.get(Routes.guildBans(guildId), {
      query: new URLSearchParams({ limit: "1000", after }),
    })) as APIBan[];
    out.push(...page);
    if (page.length < 1000) return out;
    after = page.at(-1)!.user.id;
  }
}

export function selectMembers(snap: Snapshot, members: APIGuildMember[], select: MemberSelector): APIGuildMember[] {
  const roleIds = (refs: string[] | undefined) =>
    refs?.map((ref) => {
      const role = snap.roles.find((r) => r.id === ref || r.name === ref);
      if (!role) throw new Error(t('The role "{ref}" was not found', { ref }));
      return role.id;
    });
  const any = roleIds(select.hasRole);
  const none = roleIds(select.lacksRole);
  return members.filter((m) => {
    if (m.user.bot && !select.includeBots) return false;
    if (any && !m.roles.some((r) => any.includes(r))) return false;
    if (none && m.roles.some((r) => none.includes(r))) return false;
    if (select.noRoles && m.roles.length) return false;
    if (select.joinedBefore && Date.parse(m.joined_at ?? "") >= Date.parse(select.joinedBefore)) return false;
    if (select.joinedAfter && Date.parse(m.joined_at ?? "") <= Date.parse(select.joinedAfter)) return false;
    return true;
  });
}

const MODERATION = new Set(["kick", "ban", "timeout"]);

/** Replaces `select` with one action per matching member; members the actor or bot may not touch are skipped. */
export function expandSelectors(snap: Snapshot, members: APIGuildMember[], actions: MemberAction[]) {
  const ctx = new PlanContext(snap);
  const notes: string[] = [];
  const expanded = actions.flatMap((a): MemberAction[] => {
    if (a.action === "prune" || !("select" in a) || !a.select) return [a];
    const { select, ...rest } = a;
    const matched = selectMembers(snap, members, select).filter(
      (m) => m.user.id !== snap.guild.ownerId && m.user.id !== snap.bot.userId,
    );
    const allowed = MODERATION.has(a.action)
      ? matched.filter((m) => {
          if (ctx.whoCannotModerate(m.user.id, m.roles)) return false;
          if (a.action !== "timeout") return true;
          const perms = snap.roles
            .filter((r) => m.roles.includes(r.id))
            .reduce((acc, r) => acc | BigInt(r.permissions), 0n);
          return !has(perms, PermissionFlagsBits.Administrator);
        })
      : matched;
    if (allowed.length < matched.length)
      notes.push(
        t("{action}: left out {count} people who can't be managed because of role order or permissions", {
          action: a.action,
          count: matched.length - allowed.length,
        }),
      );
    if (!allowed.length) notes.push(t("{action}: no members match", { action: a.action }));
    return allowed.map((m) => ({ ...rest, user: m.user.id }) as MemberAction);
  });
  return { actions: expanded, notes };
}

export function targetsFromLists(
  userIds: string[],
  members: APIGuildMember[],
  bans: APIBan[],
): Map<string, TargetMember> {
  const memberById = new Map(members.map((m) => [m.user.id, m]));
  const banned = new Map(bans.map((b) => [b.user.id, b.user.username]));
  return new Map(
    userIds.map((id) => {
      const m = memberById.get(id);
      return [
        id,
        {
          userId: id,
          username: m?.user.username ?? banned.get(id) ?? id,
          member: m
            ? { roles: m.roles, nick: m.nick ?? null, timedOutUntil: m.communication_disabled_until ?? null }
            : null,
          banned: banned.has(id),
        },
      ];
    }),
  );
}
