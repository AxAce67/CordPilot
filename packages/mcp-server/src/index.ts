import type { Actor, Ctx } from "@cordpilot/core";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerFeatureTools } from "./features";
import { createKit } from "./kit";
import { registerMemberTools } from "./members";
import { registerOperationTools } from "./operations";
import { registerStructureTools } from "./structure";

export function createMcpServer(ctx: Ctx, actor: Actor, log: (e: unknown) => void = console.error): McpServer {
  const server = new McpServer({ name: "cordpilot", version: "0.2.0" });
  const kit = createKit(server, ctx, actor, log);
  registerStructureTools(kit);
  registerMemberTools(kit);
  registerFeatureTools(kit);
  registerOperationTools(kit);
  return server;
}
