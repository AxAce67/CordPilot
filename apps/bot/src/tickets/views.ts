import { formatDuration, type StoredTicketType } from "@cordpilot/core";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  FileBuilder,
  SectionBuilder,
  StringSelectMenuBuilder,
  ThumbnailBuilder,
} from "discord.js";
import { t, type Lang } from "../i18n";
import { COLORS, divider, relativeTime, shortTime, text } from "../ui";
import { customId, ticketLabel } from "./logic";
import type { Ticket } from "./runtime";

export type TicketState = "waiting" | "active" | "confirming" | "closed" | "deleted";

export function stateOf(ticket: Ticket): TicketState {
  if (ticket.status === "deleted") return "deleted";
  if (ticket.status === "closed") return "closed";
  if (ticket.closeRequest) return "confirming";
  return ticket.claimedBy ? "active" : "waiting";
}

const STATE_COLOR: Record<TicketState, number> = {
  waiting: COLORS.warning,
  active: COLORS.brand,
  confirming: COLORS.success,
  closed: COLORS.muted,
  deleted: COLORS.muted,
};

const stateLabel = (state: TicketState, lang: Lang) =>
  t(lang, ({ waiting: "statusWaiting", active: "statusActive", confirming: "statusConfirming", closed: "statusClosed", deleted: "statusDeleted" } as const)[state]);

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export const priorityLabel = (p: string, lang: Lang) => t(lang, `priority_${p}` as "priority_normal");

const typeLabel = (ticket: Ticket, type: StoredTicketType | undefined) => type?.label ?? ticket.typeKey;
const button = (id: string, label: string, style: ButtonStyle, disabled = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);

export function ticketView(ticket: Ticket, type: StoredTicketType | undefined, lang: Lang, avatarUrl: string) {
  const state = stateOf(ticket);
  const status = [
    stateLabel(state, lang),
    ...(ticket.claimedBy ? [t(lang, "claimedLine", { user: `<@${ticket.claimedBy}>` })] : []),
    t(lang, "openedAgo", { time: relativeTime(ticket.createdAt) }),
  ].join(" ・ ");
  const container = new ContainerBuilder()
    .setAccentColor(STATE_COLOR[state])
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(text(`## ${typeLabel(ticket, type)}  ${ticketLabel(ticket.number)}\n-# ${status}`))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)),
    )
    .addSeparatorComponents(divider())
    .addTextDisplayComponents(text(`${t(lang, "greeting", { user: `<@${ticket.openerId}>` })}\n${type?.welcomeMessage ?? t(lang, "welcomeDefault")}`));
  if (ticket.answers.length)
    container
      .addSeparatorComponents(divider())
      .addTextDisplayComponents(text(ticket.answers.map((a) => `**${a.label}**\n${a.value.trim() || "—"}`).join("\n\n").slice(0, 3900)));
  if (ticket.status === "open")
    container
      .addSeparatorComponents(divider())
      .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(button(customId.ticket("close", ticket.id), t(lang, "close"), ButtonStyle.Danger)));
  return container;
}

export function staffView(ticket: Ticket, lang: Lang) {
  const container = new ContainerBuilder()
    .setAccentColor(COLORS.staff)
    .addTextDisplayComponents(
      text(
        `**${t(lang, "staffTitle")}**\n-# ${t(lang, "staffLine", {
          claimed: ticket.claimedBy ? `<@${ticket.claimedBy}>` : t(lang, "unclaimed"),
          priority: priorityLabel(ticket.priority, lang),
        })}`,
      ),
    );
  if (ticket.status !== "open") return container;
  const confirming = Boolean(ticket.closeRequest);
  return container
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        ticket.claimedBy
          ? button(customId.ticket("unclaim", ticket.id), t(lang, "unclaim"), ButtonStyle.Secondary)
          : button(customId.ticket("claim", ticket.id), t(lang, "claim"), ButtonStyle.Primary),
        button(customId.ticket("closeRequest", ticket.id), t(lang, "askResolved"), ButtonStyle.Secondary, confirming),
        button(customId.ticket("transcript", ticket.id), t(lang, "transcript"), ButtonStyle.Secondary),
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(customId.ticket("priority", ticket.id))
          .setPlaceholder(t(lang, "priorityPlaceholder"))
          .addOptions(PRIORITIES.map((p) => ({ label: priorityLabel(p, lang), value: p, default: p === ticket.priority }))),
      ),
    );
}

export function closeRequestView(ticket: Ticket, lang: Lang, deadline: Date, answer?: "resolved" | "notYet") {
  const container = new ContainerBuilder().setAccentColor(STATE_COLOR.confirming);
  if (answer) return container.addTextDisplayComponents(text(t(lang, answer === "resolved" ? "answeredResolved" : "answeredNotYet")));
  return container
    .addTextDisplayComponents(
      text(`${t(lang, "resolvedQuestion", { user: `<@${ticket.openerId}>` })}\n-# ${t(lang, "autoCloseAt", { time: relativeTime(deadline) })}`),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        button(customId.ticket("resolved", ticket.id), t(lang, "resolved"), ButtonStyle.Success),
        button(customId.ticket("notYet", ticket.id), t(lang, "notYet"), ButtonStyle.Secondary),
      ),
    );
}

export function closedView(ticket: Ticket, lang: Lang, opts: { who: string; deleteAt: Date | null; transcriptSaved: boolean; reopenedBy?: string }) {
  const container = new ContainerBuilder().setAccentColor(STATE_COLOR.closed);
  if (opts.reopenedBy) return container.addTextDisplayComponents(text(t(lang, "reopenedBy", { user: `<@${opts.reopenedBy}>` })));
  const lines = [
    `### ${t(lang, "closedTitle")}`,
    `-# ${t(lang, "closedLine", { user: opts.who, reason: ticket.closeReason || t(lang, "noReason") })}`,
    ...(opts.transcriptSaved ? (opts.deleteAt ? [t(lang, "deleteAt", { time: relativeTime(opts.deleteAt) })] : []) : [t(lang, "transcriptFailed")]),
  ];
  return container.addTextDisplayComponents(text(lines.join("\n"))).addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      button(customId.ticket("reopen", ticket.id), t(lang, "reopen"), ButtonStyle.Secondary),
      button(customId.ticket("transcript", ticket.id), t(lang, "transcript"), ButtonStyle.Secondary),
      button(customId.ticket("delete", ticket.id), t(lang, "deleteNow"), ButtonStyle.Danger),
    ),
  );
}

export function logCardView(ticket: Ticket, type: StoredTicketType | undefined, lang: Lang) {
  const state = stateOf(ticket);
  const lines = [
    [
      t(lang, "cardOpener", { user: `<@${ticket.openerId}>` }),
      t(lang, "cardClaimed", { user: ticket.claimedBy ? `<@${ticket.claimedBy}>` : t(lang, "unclaimed") }),
      t(lang, "cardPriority", { priority: priorityLabel(ticket.priority, lang) }),
    ].join(" ・ "),
    [
      t(lang, "cardCreated", { time: shortTime(ticket.createdAt) }),
      ...(ticket.firstResponseAt
        ? [t(lang, "cardFirstReply", { duration: formatDuration(ticket.firstResponseAt.getTime() - ticket.createdAt.getTime(), lang) })]
        : []),
      ...(ticket.closedAt ? [t(lang, "cardResolved", { duration: formatDuration(ticket.closedAt.getTime() - ticket.createdAt.getTime(), lang) })] : []),
    ].join(" ・ "),
    ...(ticket.closedAt
      ? [t(lang, "cardClosedBy", { user: ticket.closedBy ? `<@${ticket.closedBy}>` : t(lang, "system"), reason: ticket.closeReason || t(lang, "noReason") })]
      : []),
    ...(ticket.rating ? [`${t(lang, "cardRating", { rating: ticket.rating })}${ticket.feedback ? `「${ticket.feedback}」` : ""}`] : []),
  ];
  const container = new ContainerBuilder()
    .setAccentColor(STATE_COLOR[state])
    .addTextDisplayComponents(text(`### ${ticketLabel(ticket.number)} ${typeLabel(ticket, type)}\n-# ${stateLabel(state, lang)}`))
    .addSeparatorComponents(divider())
    .addTextDisplayComponents(text(lines.join("\n")));
  if (state !== "deleted")
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel(t(lang, "openChannel"))
          .setURL(`https://discord.com/channels/${ticket.guildId}/${ticket.channelId}`),
      ),
    );
  return container;
}

export function closedDmView(ticket: Ticket, type: StoredTicketType | undefined, lang: Lang, guildName: string, fileName: string | null) {
  const container = new ContainerBuilder()
    .setAccentColor(COLORS.brand)
    .addTextDisplayComponents(
      text(
        [
          `### ${t(lang, "dmClosedTitle", { guild: guildName, ticket: `${typeLabel(ticket, type)} ${ticketLabel(ticket.number)}` })}`,
          `-# ${t(lang, "dmReason", { reason: ticket.closeReason || t(lang, "noReason") })}`,
          ...(fileName ? [t(lang, "dmTranscript")] : []),
        ].join("\n"),
      ),
    );
  if (fileName) container.addFileComponents(new FileBuilder().setURL(`attachment://${fileName}`));
  if (type?.rating !== false) container.addSeparatorComponents(divider()).addTextDisplayComponents(text(ratingPrompt(ticket, lang)));
  if (type?.rating !== false && !ticket.rating)
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        [1, 2, 3, 4, 5].map((n) => button(`tk:rate:${ticket.id}:${n}`, String(n), ButtonStyle.Secondary)),
      ),
    );
  if (ticket.rating && !ticket.feedback)
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(button(`tk:comment:${ticket.id}`, t(lang, "addComment"), ButtonStyle.Secondary)),
    );
  return container;
}

function ratingPrompt(ticket: Ticket, lang: Lang) {
  if (!ticket.rating) return `**${t(lang, "ratePrompt")}**`;
  return `${t(lang, "rateThanks", { rating: ticket.rating })}${ticket.feedback ? `\n「${ticket.feedback}」` : ""}`;
}
