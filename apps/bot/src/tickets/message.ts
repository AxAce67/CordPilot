import {
  buttonDefault,
  discordButtonStyle,
  isRatingButton,
  renderText,
  translate,
  type Surface,
  type TicketButton,
  type TicketsConfig,
} from "@cordpilot/core";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, type StringSelectMenuBuilder } from "discord.js";
import { customId, ticketLabel } from "./logic";
import type { Ticket } from "./runtime";

type Row = ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<StringSelectMenuBuilder>;
type Body = { title?: string; details: string; color: number; thumbnail?: string; rows?: Row[] };

export function stateOf(ticket: Ticket) {
  if (ticket.status === "deleted") return "deleted";
  if (ticket.status === "closed") return "closed";
  if (ticket.closeRequest) return "confirming";
  return ticket.claimedBy ? "active" : "waiting";
}

export function messageFor(ticket: Ticket, config: TicketsConfig | null, surface: Surface) {
  const lang = config?.language ?? "en";
  const type = config?.types.find((t) => t.key === ticket.typeKey);
  const template = config?.templates?.[surface];
  const number = ticketLabel(ticket.number);
  const label = type?.label ?? ticket.typeKey;
  const state = stateOf(ticket);

  function button(action: TicketButton) {
    const base = buttonDefault(action, (label) => translate(lang, label));
    const edit = template?.buttons?.[action];
    const builder = new ButtonBuilder().setLabel(edit?.label ?? base.label);
    if (action === "link")
      return builder
        .setStyle(ButtonStyle.Link)
        .setURL(`https://discord.com/channels/${ticket.guildId}/${ticket.channelId}`);
    const id = isRatingButton(action) ? `tk:rate:${ticket.id}:${action.slice(4)}` : customId.ticket(action, ticket.id);
    return builder.setCustomId(id).setStyle(discordButtonStyle(edit?.style ?? base.style));
  }

  function build({ title, details, color, thumbnail, rows = [] }: Body) {
    const vars = { details, user: `<@${ticket.openerId}>`, number, type: label, status: state };
    const description = template?.description ? renderText(template.description, vars, 4096) : details.slice(0, 4096);
    return {
      embeds: [
        {
          title: template?.title ? renderText(template.title, vars, 256) : title?.slice(0, 256),
          description: description || undefined,
          color: template?.color ? parseInt(template.color.replace("#", ""), 16) : color,
          ...(thumbnail ? { thumbnail: { url: thumbnail } } : {}),
        },
      ],
      components: rows.map((row) => row.toJSON()),
    };
  }

  return { lang, type, label, number, state, button, build } as const;
}
