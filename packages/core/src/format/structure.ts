import { labelOf } from "../plan/describe";
import { t } from "../i18n";
import { ChannelType } from "discord-api-types/v10";
import { GUILD_ATTRS, guildValue, systemMessages } from "../guild-attrs";
import { changedWindow } from "../plan/order";
import { type RoleRef, type Step } from "../plan";
import { compareRoles } from "../snapshot";
import { FEATURE_LABELS, SYSTEM_MESSAGE_LABELS, kindLabel, type Formatters, type Namer } from "./context";

const automodLines = ({ roleName, channelName }: Namer, s: Step & { op: "create_automod" | "update_automod" }) => {
  const meta = s.body.trigger_metadata as Record<string, unknown>;
  const describe = (a: (typeof s.actions)[number]) =>
    a.type === 1
      ? t("block{message}", {
          message: a.metadata.custom_message ? t(" ({message})", { message: a.metadata.custom_message }) : "",
        })
      : a.type === 2
        ? t("notify #{channel}", { channel: a.channel ? channelName(a.channel) : "?" })
        : a.type === 3
          ? t("timeout for {seconds} s", { seconds: a.metadata.duration_seconds })
          : t("block the action");
  return [
    (s.op === "create_automod"
      ? `+ ${t('Create AutoMod "{name}"', { name: s.name })}`
      : `~ ${t('Change AutoMod "{name}"', { name: s.name })}`) + (s.body.enabled === false ? t(" (off)") : ""),
    ...Object.entries(meta)
      .filter(([, v]) => (Array.isArray(v) ? v.length : v !== undefined && v !== false))
      .map(([k, v]) => `      ${k}: ${Array.isArray(v) ? v.join(", ") : v}`),
    `      ${t("Actions: {actions}", { actions: s.actions.map(describe).join(" / ") })}`,
    ...(s.exemptRoles.length
      ? [`      ${t("Exempt roles: {roles}", { roles: s.exemptRoles.map(roleName).join(", ") })}`]
      : []),
    ...(s.exemptChannels.length
      ? [`      ${t("Exempt channels: {channels}", { channels: s.exemptChannels.map(channelName).join(", ") })}`]
      : []),
  ];
};

export const structureLines: Formatters<
  | "create_role"
  | "update_role"
  | "delete_role"
  | "reorder_roles"
  | "create_channel"
  | "update_channel"
  | "delete_channel"
  | "reorder_channels"
  | "update_guild"
  | "set_guild_image"
  | "create_emoji"
  | "update_emoji"
  | "delete_emoji"
  | "create_sticker"
  | "update_sticker"
  | "delete_sticker"
  | "create_sound"
  | "update_sound"
  | "delete_sound"
  | "create_automod"
  | "update_automod"
  | "delete_automod"
  | "update_welcome_screen"
  | "update_onboarding"
  | "update_widget"
> = {
  create_role: ({ roleBodyLines }, s) => [
    `+ ${t('Create role "{name}"', { name: s.name })}`,
    ...roleBodyLines({ ...s.body, name: undefined }),
  ],
  update_role: ({ snap, roleBodyLines }, s) => [
    `~ ${t('Change role "{name}"', { name: s.name })}`,
    ...roleBodyLines(
      s.body,
      snap.roles.find((r) => r.id === s.roleId),
    ),
  ],
  delete_role: (_, s) => [`- ${t('Delete role "{name}"', { name: s.name })}`],
  reorder_roles: ({ plan, snap, roleName }, s) => {
    const key = (r: RoleRef) => (r.kind === "role" ? r.id : `new:${r.name}`);
    const created = plan.steps.flatMap((x) => (x.op === "create_role" ? [`new:${x.name}`] : []));
    const current = snap.roles
      .filter((r) => r.id !== snap.guild.id)
      .sort((a, b) => compareRoles(b, a))
      .map((r) => r.id);
    const [first, last] = changedWindow(s.order.map(key), [...current, ...created]) ?? [0, s.order.length - 1];
    return [
      `↕ ${t("Reorder roles (from the top): {order}", {
        order: s.order
          .slice(first, last + 1)
          .map(roleName)
          .join(" > "),
      })}`,
    ];
  },
  create_channel: ({ parentName, overwriteLines, channelBodyLines }, s) => [
    `+ ${t('Create {type} "{name}"', { type: kindLabel(s.type), name: s.name })}` +
      (s.type === ChannelType.GuildCategory ? "" : ` in ${parentName(s.parent)}`),
    ...channelBodyLines(s.body),
    ...(s.overwrites?.length ? [`    ${t("Permission overwrites:")}`, ...overwriteLines(s.overwrites)] : []),
  ],
  update_channel: ({ snap, parentName, overwriteLines, channelBodyLines }, s) => [
    `~ ${t('Change {type} "{name}"', { type: kindLabel(s.type), name: s.name })}`,
    ...(s.parent !== undefined ? [`      ${t("Move to: {parent}", { parent: parentName(s.parent) })}`] : []),
    ...channelBodyLines(
      s.body,
      snap.channels.find((c) => c.id === s.channelId),
    ),
    ...(s.overwrites ? [`    ${t("Permission overwrites (replaced):")}`, ...overwriteLines(s.overwrites)] : []),
  ],
  delete_channel: (_, s) => [`- ${t('Delete {type} "{name}"', { type: kindLabel(s.type), name: s.name })}`],
  reorder_channels: ({ channelName }, s) =>
    s.groups.map(
      (grp) =>
        `↕ ${t("Order of {group}: {channels}", { group: grp.label, channels: grp.channels.map(channelName).join(", ") })}`,
    ),
  update_guild: ({ snap, channelName }, s) => {
    const out = [`~ ${t("Change server settings")}`];
    for (const attr of GUILD_ATTRS) {
      if (attr.api in s.body) out.push(`      ${t(attr.label)}: ${guildValue(attr, s.body) ?? t("none")}`);
      if (attr.api in s.channels)
        out.push(`      ${t(attr.label)}: ${s.channels[attr.api] ? channelName(s.channels[attr.api]!) : t("none")}`);
    }
    if ("system_channel_flags" in s.body) {
      const shown = systemMessages(Number(s.body.system_channel_flags));
      out.push(
        `      ${t("System messages: {values}", {
          values: Object.entries(shown)
            .map(([k, v]) => `${labelOf(SYSTEM_MESSAGE_LABELS, k)}=${v ? t("shown") : t("hidden")}`)
            .join(", "),
        })}`,
      );
    }
    if (Array.isArray(s.body.features)) {
      const next = s.body.features as string[];
      for (const [feature, label] of Object.entries(FEATURE_LABELS))
        if (next.includes(feature) !== snap.guild.features.includes(feature))
          out.push(`      ${t(label)}: ${next.includes(feature) ? t("on") : t("off")}`);
    }
    return out;
  },
  set_guild_image: (_, s) => {
    const label = { icon: t("Server icon"), banner: t("Banner"), splash: t("Invite background") }[s.field];
    return [
      s.url
        ? `~ ${t("Change {image}: {url}", { image: label, url: s.url })}`
        : `- ${t("Delete {image}", { image: label })}`,
    ];
  },
  create_emoji: ({ roleName }, s) => [
    `+ ${t("Create emoji :{name}:", { name: s.name })}`,
    `      ${t("Image: {image}", { image: s.image })}`,
    ...(s.roles.length ? [`      ${t("Allowed roles: {roles}", { roles: s.roles.map(roleName).join(", ") })}`] : []),
  ],
  update_emoji: ({ roleName }, s) => [
    `~ ${t("Change emoji :{name}:", { name: s.name })}`,
    ...(s.body.name ? [`      ${t("Name: {name}", { name: s.body.name })}`] : []),
    ...(s.roles
      ? [`      ${t("Allowed roles: {roles}", { roles: s.roles.map(roleName).join(", ") || t("everyone") })}`]
      : []),
  ],
  delete_emoji: (_, s) => [`- ${t("Delete emoji :{name}:", { name: s.name })}`],
  create_sticker: (_, s) => [
    `+ ${t('Create sticker "{name}" ({tags})', { name: s.name, tags: s.tags })}`,
    `      ${t("Image: {image}", { image: s.image })}`,
  ],
  update_sticker: (_, s) => [
    `~ ${t('Change sticker "{name}"', { name: s.name })}`,
    ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`),
  ],
  delete_sticker: (_, s) => [`- ${t('Delete sticker "{name}"', { name: s.name })}`],
  create_sound: (_, s) => [
    `+ ${t('Create sound "{name}"{emoji} (volume {volume})', { name: s.name, emoji: s.emoji ?? "", volume: s.volume })}`,
    `      ${t("Audio: {sound}", { sound: s.sound })}`,
  ],
  update_sound: (_, s) => [
    `~ ${t('Change sound "{name}"', { name: s.name })}`,
    ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`),
  ],
  delete_sound: (_, s) => [`- ${t('Delete sound "{name}"', { name: s.name })}`],
  create_automod: automodLines,
  update_automod: automodLines,
  delete_automod: (_, s) => [`- ${t('Delete AutoMod "{name}"', { name: s.name })}`],
  update_welcome_screen: ({ channelName }, s) => [
    `~ ${t("Welcome screen{state}: {channels}", { state: s.enabled ? "" : t(" (off)"), channels: s.description ?? "" })}`,
    ...s.channels.map((c) => `      ${c.emoji ?? "・"} #${channelName(c.channel)} — ${c.description}`),
  ],
  update_onboarding: ({ roleName, channelName }, s) => [
    `~ ${t("Onboarding ({state}, {mode})", { state: s.enabled ? t("on") : t("off"), mode: s.mode === 1 ? t("advanced mode") : t("default mode") })}`,
    `      ${t("Default channels: {channels}", { channels: s.defaultChannels.map(channelName).join(", ") || t("none") })}`,
    ...s.prompts.flatMap((p) => [
      `      ? ${p.title}${p.required ? t(" (required)") : ""}${p.singleSelect ? t(" (pick one)") : ""}`,
      ...p.options.map(
        (o) =>
          `        - ${o.emoji ?? ""}${o.title}` +
          (o.roles.length ? ` ${t(" → roles: {roles}", { roles: o.roles.map(roleName).join(", ") })}` : "") +
          (o.channels.length
            ? ` ${t(" → channels: {channels}", { channels: o.channels.map(channelName).join(", ") })}`
            : ""),
      ),
    ]),
  ],
  update_widget: ({ channelName }, s) => [
    `~ ${t("Widget")}`,
    ...(s.enabled !== undefined ? [`      ${t("On: {value}", { value: s.enabled })}`] : []),
    ...(s.channel !== undefined
      ? [`      ${t("Invite channel: {channel}", { channel: s.channel ? channelName(s.channel) : t("none") })}`]
      : []),
  ],
};
