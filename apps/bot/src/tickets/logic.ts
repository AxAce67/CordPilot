import type { StoredTicketType } from "@cordpilot/core";
import { OverwriteType, PermissionFlagsBits } from "discord.js";

export const TICKET_MEMBER_ALLOW = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.AttachFiles,
  PermissionFlagsBits.EmbedLinks,
];
const STAFF_ALLOW = [...TICKET_MEMBER_ALLOW, PermissionFlagsBits.ManageMessages];
const BOT_ALLOW = [...STAFF_ALLOW, PermissionFlagsBits.ManageChannels];

export const ticketLabel = (number: number) => `#${String(number).padStart(4, "0")}`;

export function channelName(type: StoredTicketType, number: number, username: string): string {
  const base =
    type.naming === "username"
      ? username
          .toLowerCase()
          .replace(/[^\p{L}\p{N}_-]+/gu, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 80) || String(number).padStart(4, "0")
      : String(number).padStart(4, "0");
  return `${type.key}-${base}`;
}

export function channelOverwrites(guildId: string, botId: string, openerId: string, type: StoredTicketType) {
  return [
    { id: guildId, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
    ...type.staffRoleIds.map((id) => ({ id, type: OverwriteType.Role, allow: STAFF_ALLOW })),
    { id: openerId, type: OverwriteType.Member, allow: TICKET_MEMBER_ALLOW },
    { id: botId, type: OverwriteType.Member, allow: BOT_ALLOW },
  ];
}

export function isStaff(memberRoleIds: string[], memberPermissions: bigint, type: StoredTicketType | undefined): boolean {
  if ((memberPermissions & (PermissionFlagsBits.Administrator | PermissionFlagsBits.ManageGuild)) !== 0n) return true;
  return Boolean(type?.staffRoleIds.some((id) => memberRoleIds.includes(id)));
}

const ACTIONS = ["claim", "unclaim", "close", "closeRequest", "reopen", "delete", "transcript", "resolved", "notYet", "closeForm", "priority", "comment", "commentForm"] as const;
export type TicketActionName = (typeof ACTIONS)[number];

export type TicketAction =
  | { kind: "open"; panel: string; type: string }
  | { kind: "select"; panel: string }
  | { kind: "form"; panel: string; type: string }
  | { kind: "rate"; ticketId: string; rating: number }
  | { kind: "ticket"; action: TicketActionName; ticketId: string };

const TICKET_ACTIONS = new Set<string>(ACTIONS);

export function parseCustomId(customId: string): TicketAction | undefined {
  const [prefix, kind, a, b] = customId.split(":");
  if (prefix !== "tk" || !kind) return undefined;
  if (kind === "open" && a && b) return { kind, panel: a, type: b };
  if (kind === "select" && a) return { kind, panel: a };
  if (kind === "form" && a && b) return { kind, panel: a, type: b };
  if (kind === "rate" && a && /^[1-5]$/.test(b ?? "")) return { kind, ticketId: a, rating: Number(b) };
  if (TICKET_ACTIONS.has(kind) && a) return { kind: "ticket", action: kind as never, ticketId: a };
  return undefined;
}

export const customId = {
  form: (panel: string, type: string) => `tk:form:${panel}:${type}`,
  ticket: (action: TicketActionName, ticketId: string) => `tk:${action}:${ticketId}`,
};
