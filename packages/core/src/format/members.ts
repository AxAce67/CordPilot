import { t } from "../i18n";
import { shown, type Formatters } from "./context";

export const memberLines: Formatters<
  | "add_member_role"
  | "remove_member_role"
  | "update_member"
  | "kick_member"
  | "ban_member"
  | "unban_member"
  | "prune_members"
> = {
  add_member_role: ({ because }, s) => [
    `+ ${t('Give role "{role}" → {user}', { role: s.role, user: s.user })}`,
    ...because(s.reason),
  ],
  remove_member_role: ({ because }, s) => [
    `- ${t('Remove role "{role}" ← {user}', { role: s.role, user: s.user })}`,
    ...because(s.reason),
  ],
  update_member: ({ channelNames, because }, s) => {
    const b = s.body;
    return [
      `~ ${t("Change member {user}", { user: s.user })}`,
      ...("nick" in b ? [`      ${t("Nickname: {name}", { name: b.nick ?? t("(reset)") })}`] : []),
      ...(s.timeoutMinutes !== undefined
        ? [
            `      ${t("Timeout: {duration}", { duration: s.timeoutMinutes === null ? t("lifted") : t("{minutes} min", { minutes: s.timeoutMinutes }) })}`,
          ]
        : []),
      ...("mute" in b ? [`      ${t("Server mute: {value}", { value: shown(b.mute) })}`] : []),
      ...("deaf" in b ? [`      ${t("Server deafen: {value}", { value: shown(b.deaf) })}`] : []),
      ...("channel_id" in b
        ? [
            `      ${t("Voice: {value}", { value: b.channel_id ? t('move to "{channel}"', { channel: channelNames.get(b.channel_id as string) ?? b.channel_id }) : t("disconnect") })}`,
          ]
        : []),
      ...because(s.reason),
    ];
  },
  kick_member: ({ because }, s) => [`- ${t("Kick {user}", { user: s.user })}`, ...because(s.reason)],
  ban_member: ({ because }, s) => [
    `- BAN ${s.user}` +
      (s.deleteMessageSeconds
        ? t(" (deletes messages from the last {hours} h)", { hours: s.deleteMessageSeconds / 3600 })
        : ""),
    ...because(s.reason),
  ],
  unban_member: ({ because }, s) => [`+ ${t("Unban {user}", { user: s.user })}`, ...because(s.reason)],
  prune_members: ({ roleNames, because }, s) => [
    `- ${t("Prune inactive members: kick {count} people with no activity for {days} days or more", { days: s.days, count: s.count })}` +
      (s.roles.length
        ? t(" (also people who only have the roles {roles})", {
            roles: s.roles.map((r) => roleNames.get(r) ?? r).join(", "),
          })
        : t(" (only people without roles)")),
    ...because(s.reason),
  ],
};
