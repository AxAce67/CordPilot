import { t } from "../i18n";
import { labelOf, MODULE_LABELS } from "../plan/describe";
import { MODES } from "../labels";
import type { Formatters } from "./context";
import { publicationLines } from "./publication";

export const moduleLines: Formatters<
  | "set_approval_mode"
  | "lockdown"
  | "trap_notice"
  | "publish"
  | "staff_case"
  | "assign_ticket"
  | "review_member"
  | "post_panel"
  | "update_panel"
  | "delete_panel_message"
  | "set_module_config"
> = {
  set_approval_mode: (_, s) => [
    `~ ${t("Change approval mode: {from} → {to}", { from: t(MODES[s.from]), to: t(MODES[s.mode]) })}`,
  ],
  lockdown: ({ channelNames }, s) => [
    (s.unlock ? "+ " : "- ") +
      t(s.unlock ? "Unlock #{channel}" : "Block posting for @everyone #{channel}", {
        channel: channelNames.get(s.channelId) ?? s.channelId,
      }),
  ],
  trap_notice: ({ channelNames }, s) => [
    `+ ${t("Post the do-not-post notice #{channel}", { channel: channelNames.get(s.channelId) ?? s.channelId })}`,
  ],
  publish: publicationLines,
  staff_case: (_, s) => {
    const e = s.entry;
    if (e.action === "revoke")
      return [
        `- ${t("Revoke record {user} / {caseId} · {total} points", { user: e.user, caseId: e.caseId, total: s.total })}`,
      ];
    if (e.action === "note") return [`+ ${t("Add staff note {user}", { user: e.user })}`];
    return [
      `+ ${t("Warn {user} +{points} → {total} points", { user: e.user, points: e.points, total: s.total })}`,
      `      ${t("Reason: {reason}", { reason: e.reason })}`,
      `      ${s.days ? t("Valid for {days} days", { days: s.days }) : t("Does not expire")}`,
      ...(s.dm ? [`      ${t("DM to the member")}`] : []),
      ...(s.review ? [`      ${t("Ban review (never bans automatically)")}`] : []),
    ];
  },
  assign_ticket: (_, s) => [
    `~ ${t("#{number} handled by: {from} → {to}", {
      number: s.number,
      from: s.from ?? t("nobody"),
      to: s.to ?? t("nobody"),
    })}`,
  ],
  review_member: (_, s) => [
    `~ ${t("Join review {user}: {decision}", { user: s.user, decision: s.approve ? t("allow") : t("refuse") })}`,
  ],
  post_panel: ({ channelNames }, s) => [
    `+ ${t('Post panel "{panel}" in #{channel}', { panel: s.panelKey, channel: channelNames.get(s.channelId) ?? s.channelId })}`,
  ],
  update_panel: ({ channelNames }, s) => [
    `~ ${t('Update panel "{panel}" in #{channel}', { panel: s.panelKey, channel: channelNames.get(s.channelId) ?? s.channelId })}`,
  ],
  delete_panel_message: (_, s) => [`- ${t('Delete panel "{panel}"', { panel: s.panelKey })}`],
  set_module_config: (_, s) => [
    `~ ${t("Change settings: {module}", { module: labelOf(MODULE_LABELS, s.module) })}`,
    ...s.summary.map((x) => `      ${x}`),
  ],
};
