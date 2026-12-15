import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createRest, LOCAL_ACTOR, runDeliveries } from "@cordpilot/core";
import { createDb, runMigrations } from "@cordpilot/db";
import { createMcpServer } from "@cordpilot/mcp-server";

// stdout is the MCP channel.
const log = (...args: unknown[]) => console.error("[cordpilot-mcp]", ...args);

const db = createDb();
await runMigrations(db);
const ctx = { db, rest: createRest() };
const server = createMcpServer(ctx, LOCAL_ACTOR, log);
await server.connect(new StdioServerTransport());
runDeliveries(ctx, log);
log("ready");
