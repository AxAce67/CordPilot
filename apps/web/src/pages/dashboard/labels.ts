import { MODES } from "../../../../../packages/core/src/labels";
import type { Key } from "../../i18n";

/** Names of the kinds, sources, states and approval modes of an operation. */
export const OPERATION: Record<string, Key> = {
  automation: "Automation & bot",
  levels: "Levels",
  staff: "Staff action",
  security: "Security",
  publication: "Message",
  mcp: "MCP",
  dashboard: "Web",
  slash: "Discord",
  server_spec: "Server structure",
  member_actions: "Member actions",
  server_actions: "Server actions",
  approval_mode: "Approval mode",
  ticket_assignment: "Ticket assignment",
  member_review: "Member review",
  module_config: "Feature settings",
  planned: "Planned",
  awaiting_approval: "Pending approval",
  applying: "Applying",
  applied: "Applied",
  failed: "Failed",
  declined: "Declined",
  superseded: "Superseded",
  discarded: "Discarded",
  started: "Application started",
  rejected: "Could not apply",
  ...MODES,
};
