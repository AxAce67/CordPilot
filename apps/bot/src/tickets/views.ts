import { formatDuration, ratingActions, type TicketsConfig, translate, type Key, type Lang } from "@cordpilot/core";
import { ActionRowBuilder, StringSelectMenuBuilder, type ButtonBuilder } from "discord.js";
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
  translate(
    lang,
    (
      {
        waiting: "Waiting",
        active: "In progress",
        confirming: "Awaiting confirmation",
        closed: "Closed",
        deleted: "Deleted",
      } as const
    )[state],
  );

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
const PRIORITY: Record<string, Key> = { low: "Low", normal: "Normal", high: "High", urgent: "Urgent" };
const priorityLabel = (p: string, lang: Lang) => (PRIORITY[p] ? translate(lang, PRIORITY[p]) : p);

export function ticketView(ticket: Ticket, config: Config, thumbnail?: string) {
  const { lang, type, label, number, state, button, build } = messageFor(ticket, config, "ticket");
  const status = [
    stateLabel(state, lang),
    ...(ticket.claimedBy ? [translate(lang, "Handled by {user}", { user: `<@${ticket.claimedBy}>` })] : []),
    translate(lang, "Opened {time}", { time: relativeTime(ticket.createdAt) }),
  ].join(" ・ ");
  return build({
    title: `${label}  ${number}`,
    details: [
      status,
      translate(lang, "Thanks for reaching out, {user}.", { user: `<@${ticket.openerId}>` }),
      type?.welcomeMessage ??
        translate(lang, "A staff member will be with you soon. The more detail you share, the faster we can help."),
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
      .setPlaceholder(translate(lang, "Change priority"))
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
    title: translate(lang, "Staff"),
    details: translate(lang, "Handled by {claimed} ・ Priority {priority}", {
      claimed: ticket.claimedBy ? `<@${ticket.claimedBy}>` : translate(lang, "nobody yet"),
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
      ? translate(lang, answer === "resolved" ? "Closing as resolved." : "Staff will keep helping you.")
      : [
          translate(lang, "{user}, is your issue resolved?", { user: `<@${ticket.openerId}>` }),
          translate(lang, "If there is no answer, this ticket closes {time}.", { time: relativeTime(deadline) }),
        ].join("\n"),
    color: STATE_COLOR.confirming,
    rows: answer ? [] : [row(button("resolved"), button("notYet"))],
  });
}

type CloseInfo = { who: string; deleteAt: Date | null; transcriptSaved: boolean } | { reopenedBy: string };

export function closedView(ticket: Ticket, config: Config, opts: CloseInfo) {
  const { lang, button, build } = messageFor(ticket, config, "closed");
  if ("reopenedBy" in opts)
    return build({
      details: translate(lang, "Reopened by {user}.", { user: `<@${opts.reopenedBy}>` }),
      color: STATE_COLOR.closed,
    });
  const lines = [
    translate(lang, "Closed by {user} ・ Reason: {reason}", {
      user: opts.who,
      reason: ticket.closeReason || translate(lang, "none"),
    }),
  ];
  if (!opts.transcriptSaved)
    lines.push(
      translate(
        lang,
        "The transcript could not be saved, so automatic deletion is paused. Save it with Transcript before deleting.",
      ),
    );
  else if (opts.deleteAt)
    lines.push(translate(lang, "This channel will be deleted {time}.", { time: relativeTime(opts.deleteAt) }));
  return build({
    title: translate(lang, "Ticket closed"),
    details: lines.join("\n"),
    color: STATE_COLOR.closed,
    rows: [row(button("reopen"), button("transcript"), button("delete"))],
  });
}

export function logCardView(ticket: Ticket, config: Config) {
  const { lang, label, number, state, button, build } = messageFor(ticket, config, "log");
  const lines = [
    [
      translate(lang, "Opened by {user}", { user: `<@${ticket.openerId}>` }),
      translate(lang, "Handled by {user}", {
        user: ticket.claimedBy ? `<@${ticket.claimedBy}>` : translate(lang, "nobody yet"),
      }),
      translate(lang, "Priority {priority}", { priority: priorityLabel(ticket.priority, lang) }),
    ].join(" ・ "),
    [
      translate(lang, "Opened {time}", { time: shortTime(ticket.createdAt) }),
      ...(ticket.firstResponseAt
        ? [
            translate(lang, "First reply in {duration}", {
              duration: formatDuration(ticket.firstResponseAt.getTime() - ticket.createdAt.getTime(), lang),
            }),
          ]
        : []),
      ...(ticket.closedAt
        ? [
            translate(lang, "Resolved in {duration}", {
              duration: formatDuration(ticket.closedAt.getTime() - ticket.createdAt.getTime(), lang),
            }),
          ]
        : []),
    ].join(" ・ "),
    ...(ticket.closedAt
      ? [
          translate(lang, "Closed by {user} ・ Reason: {reason}", {
            user: ticket.closedBy ? `<@${ticket.closedBy}>` : translate(lang, "automation"),
            reason: ticket.closeReason || translate(lang, "none"),
          }),
        ]
      : []),
    ...(ticket.rating
      ? [
          `${translate(lang, "Rating {rating} / 5", { rating: ticket.rating })}${ticket.feedback ? ` “${ticket.feedback}”` : ""}`,
        ]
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
  const lines = [translate(lang, "Reason: {reason}", { reason: ticket.closeReason || translate(lang, "none") })];
  if (fileName) lines.push(translate(lang, "The transcript is attached."));
  const rows = [];
  if (type?.rating !== false) {
    lines.push(ratingPrompt(ticket, lang));
    if (!ticket.rating) rows.push(row(...ratingActions.map(button)));
    else if (!ticket.feedback) rows.push(row(button("comment")));
  }
  return build({
    title: translate(lang, "Your ticket {ticket} in {guild} was closed", {
      guild: guildName,
      ticket: `${label} ${number}`,
    }),
    details: lines.join("\n"),
    color: COLORS.brand,
    rows,
  });
}

function ratingPrompt(ticket: Ticket, lang: Lang) {
  if (!ticket.rating) return `**${translate(lang, "How was your experience?")}**`;
  return `${translate(lang, "You rated {rating} / 5. Thank you!", { rating: ticket.rating })}${ticket.feedback ? `\n“${ticket.feedback}”` : ""}`;
}
