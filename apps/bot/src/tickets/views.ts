import { formatDuration, ratingActions, type TicketsConfig } from "@cordpilot/core";
import { ActionRowBuilder, StringSelectMenuBuilder, type ButtonBuilder } from "discord.js";
import { t, type Lang } from "../i18n";
import { COLORS, relativeTime, shortTime } from "../ui";
import { customId } from "./logic";
import { messageFor, type stateOf } from "./message";
import type { Ticket } from "./runtime";

type TicketState = ReturnType<typeof stateOf>;
type Config = TicketsConfig | null;
const row = (...buttons: ButtonBuilder[]) => new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);

const STATE_COLOR: Record<TicketState, number> = {
  waiting: COLORS.warning,
  active: COLORS.brand,
  confirming: COLORS.success,
  closed: COLORS.muted,
  deleted: COLORS.muted,
};

const stateLabel = (state: TicketState, lang: Lang) =>
  t(
    lang,
    (
      {
        waiting: "statusWaiting",
        active: "statusActive",
        confirming: "statusConfirming",
        closed: "statusClosed",
        deleted: "statusDeleted",
      } as const
    )[state],
  );

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
const priorityLabel = (p: string, lang: Lang) => t(lang, `priority_${p}` as "priority_normal");

export function ticketView(ticket: Ticket, config: Config, thumbnail?: string) {
  const { lang, type, label, number, state, button, build } = messageFor(ticket, config, "ticket");
  const status = [
    stateLabel(state, lang),
    ...(ticket.claimedBy ? [t(lang, "claimedLine", { user: `<@${ticket.claimedBy}>` })] : []),
    t(lang, "openedAgo", { time: relativeTime(ticket.createdAt) }),
  ].join(" ・ ");
  return build({
    title: `${label}  ${number}`,
    details: [
      status,
      t(lang, "greeting", { user: `<@${ticket.openerId}>` }),
      type?.welcomeMessage ?? t(lang, "welcomeDefault"),
      ...ticket.answers.map((a) => `**${a.label}**\n${a.value.trim() || "—"}`),
    ].join("\n"),
    color: STATE_COLOR[state],
    thumbnail,
    rows: ticket.status === "open" ? [row(button("close"))] : [],
  });
}

export function staffView(ticket: Ticket, config: Config) {
  const { lang, button, build } = messageFor(ticket, config, "staff");
  const rows = [];
  if (ticket.status === "open") {
    const priority = new StringSelectMenuBuilder()
      .setCustomId(customId.ticket("priority", ticket.id))
      .setPlaceholder(t(lang, "priorityPlaceholder"))
      .addOptions(PRIORITIES.map((p) => ({ label: priorityLabel(p, lang), value: p, default: p === ticket.priority })));
    rows.push(
      row(
        button(ticket.claimedBy ? "unclaim" : "claim"),
        button("closeRequest").setDisabled(Boolean(ticket.closeRequest)),
        button("transcript"),
      ),
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(priority),
    );
  }
  return build({
    title: t(lang, "staffTitle"),
    details: t(lang, "staffLine", {
      claimed: ticket.claimedBy ? `<@${ticket.claimedBy}>` : t(lang, "unclaimed"),
      priority: priorityLabel(ticket.priority, lang),
    }),
    color: COLORS.staff,
    rows,
  });
}

export function closeRequestView(ticket: Ticket, config: Config, deadline: Date, answer?: "resolved" | "notYet") {
  const { lang, button, build } = messageFor(ticket, config, "request");
  return build({
    details: answer
      ? t(lang, answer === "resolved" ? "answeredResolved" : "answeredNotYet")
      : [
          t(lang, "resolvedQuestion", { user: `<@${ticket.openerId}>` }),
          t(lang, "autoCloseAt", { time: relativeTime(deadline) }),
        ].join("\n"),
    color: STATE_COLOR.confirming,
    rows: answer ? [] : [row(button("resolved"), button("notYet"))],
  });
}

type CloseInfo = { who: string; deleteAt: Date | null; transcriptSaved: boolean } | { reopenedBy: string };

export function closedView(ticket: Ticket, config: Config, opts: CloseInfo) {
  const { lang, button, build } = messageFor(ticket, config, "closed");
  if ("reopenedBy" in opts)
    return build({ details: t(lang, "reopenedBy", { user: `<@${opts.reopenedBy}>` }), color: STATE_COLOR.closed });
  const lines = [t(lang, "closedLine", { user: opts.who, reason: ticket.closeReason || t(lang, "noReason") })];
  if (!opts.transcriptSaved) lines.push(t(lang, "transcriptFailed"));
  else if (opts.deleteAt) lines.push(t(lang, "deleteAt", { time: relativeTime(opts.deleteAt) }));
  return build({
    title: t(lang, "closedTitle"),
    details: lines.join("\n"),
    color: STATE_COLOR.closed,
    rows: [row(button("reopen"), button("transcript"), button("delete"))],
  });
}

export function logCardView(ticket: Ticket, config: Config) {
  const { lang, label, number, state, button, build } = messageFor(ticket, config, "log");
  const lines = [
    [
      t(lang, "cardOpener", { user: `<@${ticket.openerId}>` }),
      t(lang, "cardClaimed", { user: ticket.claimedBy ? `<@${ticket.claimedBy}>` : t(lang, "unclaimed") }),
      t(lang, "cardPriority", { priority: priorityLabel(ticket.priority, lang) }),
    ].join(" ・ "),
    [
      t(lang, "cardCreated", { time: shortTime(ticket.createdAt) }),
      ...(ticket.firstResponseAt
        ? [
            t(lang, "cardFirstReply", {
              duration: formatDuration(ticket.firstResponseAt.getTime() - ticket.createdAt.getTime(), lang),
            }),
          ]
        : []),
      ...(ticket.closedAt
        ? [
            t(lang, "cardResolved", {
              duration: formatDuration(ticket.closedAt.getTime() - ticket.createdAt.getTime(), lang),
            }),
          ]
        : []),
    ].join(" ・ "),
    ...(ticket.closedAt
      ? [
          t(lang, "cardClosedBy", {
            user: ticket.closedBy ? `<@${ticket.closedBy}>` : t(lang, "system"),
            reason: ticket.closeReason || t(lang, "noReason"),
          }),
        ]
      : []),
    ...(ticket.rating
      ? [`${t(lang, "cardRating", { rating: ticket.rating })}${ticket.feedback ? `「${ticket.feedback}」` : ""}`]
      : []),
  ];
  return build({
    title: `${number} ${label}`,
    details: [stateLabel(state, lang), ...lines].join("\n"),
    color: STATE_COLOR[state],
    rows: state === "deleted" ? [] : [row(button("link"))],
  });
}

export function closedDmView(ticket: Ticket, config: Config, guildName: string, fileName: string | null) {
  const { lang, type, label, number, button, build } = messageFor(ticket, config, "dm");
  const lines = [t(lang, "dmReason", { reason: ticket.closeReason || t(lang, "noReason") })];
  if (fileName) lines.push(t(lang, "dmTranscript"));
  const rows = [];
  if (type?.rating !== false) {
    lines.push(ratingPrompt(ticket, lang));
    if (!ticket.rating) rows.push(row(...ratingActions.map(button)));
    else if (!ticket.feedback) rows.push(row(button("comment")));
  }
  return build({
    title: t(lang, "dmClosedTitle", { guild: guildName, ticket: `${label} ${number}` }),
    details: lines.join("\n"),
    color: COLORS.brand,
    rows,
  });
}

function ratingPrompt(ticket: Ticket, lang: Lang) {
  if (!ticket.rating) return `**${t(lang, "ratePrompt")}**`;
  return `${t(lang, "rateThanks", { rating: ticket.rating })}${ticket.feedback ? `\n「${ticket.feedback}」` : ""}`;
}
