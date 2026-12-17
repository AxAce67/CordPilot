import { t } from "./i18n";
import type { ApplyResult } from "./apply";
import { CHANNEL_ATTRS } from "./channel-attrs";
import { toTicketsInput, type TicketsConfig } from "./modules/tickets";
import { GUILD_ATTRS } from "./guild-attrs";
import type { TargetMember } from "./plan";
import type { Plan } from "./plan/types";
import type { ServerSpecInput } from "./spec";

export interface Revert {
  kind: string;
  input: unknown;
  notes: string[];
}

type Entry = { id?: string; name: string };
const withoutId = <T extends Entry>(e: T): Omit<T, "id"> => {
  const { id: _id, ...rest } = e;
  return rest;
};

function revertServerSpec(plan: Plan, results: ApplyResult["results"], before: ServerSpecInput): Revert {
  const notes: string[] = [];
  const done = plan.steps.flatMap((s, i) => (results[i]?.ok ? [{ s, id: results[i]!.id }] : []));
  const del = {
    roles: [] as string[],
    channels: [] as string[],
    emojis: [] as string[],
    stickers: [] as string[],
    soundboard: [] as string[],
    automod: [] as string[],
  };
  const touched = new Set<string>();
  // Exports omit default values, so fields an operation changed need their default written back explicitly.
  const defaults = new Map<string, Record<string, unknown>>();
  const addDefaults = (id: string, values: Record<string, unknown>) =>
    defaults.set(id, { ...defaults.get(id), ...values });
  const ROLE_DEFAULTS: Record<string, [string, unknown]> = {
    color: ["color", 0],
    hoist: ["hoist", false],
    mentionable: ["mentionable", false],
    unicode_emoji: ["icon", null],
  };
  const recreate = new Set<string>();
  let reorderRoles = false;
  let reorderChannels = false;
  const spec: ServerSpecInput & Record<string, unknown> = {};

  for (const { s, id } of done) {
    switch (s.op) {
      case "create_role":
        del.roles.push(id!);
        break;
      case "create_channel":
        del.channels.push(id!);
        break;
      case "create_emoji":
        del.emojis.push(id!);
        break;
      case "create_sticker":
        del.stickers.push(id!);
        break;
      case "create_sound":
        del.soundboard.push(id!);
        break;
      case "create_automod":
        del.automod.push(id!);
        break;
      case "update_role":
        touched.add(s.roleId);
        addDefaults(
          s.roleId,
          Object.fromEntries(Object.keys(s.body).flatMap((k) => (ROLE_DEFAULTS[k] ? [ROLE_DEFAULTS[k]] : []))),
        );
        break;
      case "update_emoji":
        touched.add(s.emojiId);
        if (s.roles) addDefaults(s.emojiId, { roles: [] });
        break;
      case "update_sticker":
        touched.add(s.stickerId);
        if ("description" in s.body) addDefaults(s.stickerId, { description: "" });
        break;
      case "update_sound":
        touched.add(s.soundId);
        if ("emoji_name" in s.body) addDefaults(s.soundId, { emoji: null });
        break;
      case "update_channel":
        touched.add(s.channelId);
        addDefaults(s.channelId, {
          ...Object.fromEntries(CHANNEL_ATTRS.filter((a) => a.api in s.body).map((a) => [a.key, a.empty])),
          ...(s.overwrites ? { overwrites: [] } : {}),
        });
        break;
      case "update_automod":
        touched.add(s.ruleId);
        break;
      case "delete_role":
      case "delete_channel":
      case "delete_automod":
        recreate.add("roleId" in s ? s.roleId : "channelId" in s ? s.channelId : s.ruleId);
        if (s.op === "delete_role")
          notes.push(t('The deleted role "{name}" is created again, but members don\'t get it back', { name: s.name }));
        if (s.op === "delete_channel")
          notes.push(
            t('The deleted channel "{name}" is created again, but its messages don\'t come back', { name: s.name }),
          );
        break;
      case "delete_emoji":
      case "delete_sticker":
      case "delete_sound":
        notes.push(
          t('The deleted "{name}" can\'t be restored because its image or audio was not kept', { name: s.name }),
        );
        break;
      case "reorder_roles":
        reorderRoles = true;
        break;
      case "reorder_channels":
        reorderChannels = true;
        break;
      case "update_guild": {
        const g: Record<string, unknown> = {};
        for (const attr of GUILD_ATTRS)
          if (attr.api in s.body || attr.api in s.channels)
            g[attr.key] = (before.guild as Record<string, unknown> | undefined)?.[attr.key] ?? null;
        if ("system_channel_flags" in s.body) g.systemMessages = before.guild?.systemMessages;
        if ("features" in s.body)
          Object.assign(g, { community: before.guild?.community, invitesPaused: before.guild?.invitesPaused });
        spec.guild = { ...spec.guild, ...g };
        break;
      }
      case "update_widget":
        spec.guild = { ...spec.guild, widget: before.guild?.widget };
        break;
      case "update_welcome_screen":
        if (before.welcomeScreen) spec.welcomeScreen = before.welcomeScreen;
        else notes.push(t("The welcome screen can't be restored because its earlier state could not be read"));
        break;
      case "update_onboarding":
        if (before.onboarding) spec.onboarding = before.onboarding;
        else notes.push(t("Onboarding can't be restored because its earlier state could not be read"));
        break;
      default:
        break;
    }
  }

  const full = <T extends Entry>(e: T) => {
    const filled: Record<string, unknown> = { ...defaults.get(e.id!), ...e };
    if ("syncPermissions" in e) delete filled.overwrites;
    return filled;
  };
  const pick = <T extends Entry>(list: T[] | undefined, all: boolean): unknown[] =>
    (list ?? []).flatMap((e): unknown[] =>
      recreate.has(e.id!) ? [withoutId(e)] : touched.has(e.id!) ? [full(e)] : all ? [{ id: e.id, name: e.name }] : [],
    );

  const roles = pick(before.roles as Entry[], reorderRoles);
  if (roles.length) spec.roles = roles as never;

  const channelEntry = (c: Entry & { type?: string }, all: boolean): unknown[] =>
    recreate.has(c.id!)
      ? [withoutId(c)]
      : touched.has(c.id!)
        ? [full(c)]
        : all
          ? [{ id: c.id, name: c.name, type: c.type }]
          : [];
  const categories = (before.categories ?? []).flatMap((cat) => {
    const channels = ((cat.channels as (Entry & { type?: string })[] | undefined) ?? []).flatMap((c) =>
      channelEntry(c, reorderChannels),
    );
    const { channels: _children, ...catFields } = cat;
    const self = recreate.has(cat.id!)
      ? withoutId(catFields)
      : touched.has(cat.id!)
        ? full(catFields as Entry)
        : { id: cat.id, name: cat.name };
    return channels.length || reorderChannels || touched.has(cat.id!) || recreate.has(cat.id!)
      ? [{ ...self, channels }]
      : [];
  });
  if (categories.length) spec.categories = categories as never;
  const rootChannels = ((before.channels ?? []) as (Entry & { type?: string })[]).flatMap((c) =>
    channelEntry(c, reorderChannels),
  );
  if (rootChannels.length) spec.channels = rootChannels as never;

  for (const key of ["emojis", "stickers", "soundboard", "automod"] as const) {
    const list = pick(before[key] as Entry[] | undefined, false);
    if (list.length) spec[key] = list as never;
  }
  if (Object.values(del).some((l) => l.length)) spec.delete = del;
  return { kind: "server_spec", input: spec, notes };
}

function revertMemberActions(
  plan: Plan,
  results: ApplyResult["results"],
  before: Record<string, TargetMember>,
): Revert {
  const notes: string[] = [];
  const actions: Record<string, unknown>[] = [];
  plan.steps.forEach((s, i) => {
    if (!results[i]?.ok) return;
    switch (s.op) {
      case "add_member_role":
        actions.push({ action: "remove_roles", user: s.userId, roles: [s.roleId] });
        break;
      case "remove_member_role":
        actions.push({ action: "add_roles", user: s.userId, roles: [s.roleId] });
        break;
      case "update_member": {
        const prev = before[s.userId]?.member;
        if ("nick" in s.body) actions.push({ action: "set_nickname", user: s.userId, nickname: prev?.nick ?? null });
        if (s.timeoutMinutes !== undefined && s.timeoutMinutes !== null)
          actions.push({ action: "remove_timeout", user: s.userId });
        if (s.timeoutMinutes === null) {
          const left = prev?.timedOutUntil ? Math.ceil((Date.parse(prev.timedOutUntil) - Date.now()) / 60_000) : 0;
          if (left > 0) actions.push({ action: "timeout", user: s.userId, minutes: Math.min(left, 40320) });
        }
        if ("mute" in s.body || "deaf" in s.body)
          actions.push({
            action: "voice",
            user: s.userId,
            ...("mute" in s.body ? { mute: !s.body.mute } : {}),
            ...("deaf" in s.body ? { deafen: !s.body.deaf } : {}),
          });
        if ("channel_id" in s.body) notes.push(t("Moving {user} in voice can't be undone", { user: s.user }));
        break;
      }
      case "kick_member":
        notes.push(t("Kicking {user} can't be undone (send them an invite to rejoin)", { user: s.user }));
        break;
      case "ban_member":
        actions.push({ action: "unban", user: s.userId });
        break;
      case "unban_member":
        actions.push({ action: "ban", user: s.userId });
        break;
      default:
        break;
    }
  });
  return { kind: "member_actions", input: actions, notes };
}

function revertServerActions(
  plan: Plan,
  results: ApplyResult["results"],
  before: Record<string, string | null>,
): Revert {
  const notes: string[] = [];
  const actions: Record<string, unknown>[] = [];
  const cdn = { icon: "icons", banner: "banners", splash: "splashes" } as const;
  plan.steps.forEach((s, i) => {
    const r = results[i];
    if (!r?.ok) return;
    switch (s.op) {
      case "set_guild_image": {
        const hash = before[s.field];
        const url = hash
          ? `https://cdn.discordapp.com/${cdn[s.field]}/${plan.guildId}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}?size=4096`
          : null;
        actions.push({ action: "set_image", target: s.field, url });
        break;
      }
      case "create_invite":
        actions.push({ action: "delete_invite", code: r.id });
        break;
      case "create_webhook":
        actions.push({ action: "delete_webhook", id: r.id });
        break;
      case "create_event":
        actions.push({ action: "delete_event", id: r.id });
        break;
      case "create_giveaway":
        actions.push({ action: "delete_giveaway", id: r.id });
        break;
      case "create_poll":
        actions.push({ action: "delete_messages", channel: s.channelId, messageIds: [r.id] });
        break;
      case "create_template":
        actions.push({ action: "delete_template", code: r.id });
        break;
      case "create_thread":
        actions.push({ action: "delete_thread", thread: r.id });
        break;
      case "send_message":
        actions.push({ action: "delete_messages", channel: s.channelId, messageIds: [r.id] });
        break;
      case "pin_message":
        actions.push({ action: "unpin_message", channel: s.channelId, messageId: s.messageId });
        break;
      case "unpin_message":
        actions.push({ action: "pin_message", channel: s.channelId, messageId: s.messageId });
        break;
      case "start_stage":
        actions.push({ action: "end_stage", channel: s.channelId });
        break;
      case "update_thread":
        if ("archived" in s.body || "locked" in s.body)
          actions.push({
            action: "update_thread",
            thread: s.threadId,
            ...("archived" in s.body ? { archived: !s.body.archived } : {}),
            ...("locked" in s.body ? { locked: !s.body.locked } : {}),
          });
        if ("name" in s.body) actions.push({ action: "update_thread", thread: s.threadId, name: s.name });
        break;
      default:
        notes.push(t('"{op}" can\'t be undone', { op: s.op }));
    }
  });
  return { kind: "server_actions", input: actions, notes };
}

export function buildRevert(kind: string, plan: Plan, result: ApplyResult, before: unknown): Revert {
  if (kind === "automation")
    return { kind, input: before, notes: [t("Notices already sent and rooms already created stay.")] };
  if (kind === "staff") {
    if (plan.steps[0]?.op === "set_module_config") return { kind, input: before, notes: [] };
    return {
      kind,
      input: {},
      notes: [t("Revoke warnings and notes from the member's page. Lift any restrictions separately.")],
    };
  }
  if (kind === "security") {
    const config = plan.steps.some((s) => s.op === "set_module_config");
    if (config) return { kind, input: before, notes: [t("The channel and its notice stay.")] };
    const channels = plan.steps.flatMap((s, i) => (s.op === "lockdown" && result.results[i]?.ok ? [s.channelId] : []));
    return { kind, input: channels.length ? { ...(before as object), channels } : {}, notes: [] };
  }
  if (kind === "publication") {
    const step = plan.steps[0],
      id = result.results[0]?.id;
    if (id && "edit" in (before as object)) return { kind, input: before, notes: [] };
    if (id && step?.op === "publish")
      return {
        kind: "server_actions",
        input: [{ action: "delete_messages", channel: step.channelId, messageIds: [id] }],
        notes: [],
      };
    return { kind, input: {}, notes: [t("Scheduled posts can be stopped in the list of posts.")] };
  }
  if (kind === "levels")
    return plan.steps[0]?.op === "delete_levels"
      ? { kind, input: {}, notes: [t("Deleted levels can't be restored.")] }
      : { kind, input: before, notes: [] };
  if (kind === "ticket_assignment") return { kind, input: before, notes: [] };
  if (kind === "member_review")
    return {
      kind,
      input: {},
      notes: [t("Join decisions can't be undone. Change the member's roles directly if needed.")],
    };
  if (kind === "module_config") {
    const prev = before as { module: string; config: TicketsConfig | null };
    if (prev.module === "community") return { kind, input: prev, notes: [] };
    return {
      kind,
      input: { module: prev.module, config: prev.config ? toTicketsInput(prev.config) : null },
      notes: [],
    };
  }
  if (kind === "server_spec") return revertServerSpec(plan, result.results, before as ServerSpecInput);
  if (kind === "member_actions")
    return revertMemberActions(plan, result.results, before as Record<string, TargetMember>);
  return revertServerActions(plan, result.results, before as Record<string, string | null>);
}
