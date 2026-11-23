import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createRest, LOCAL_ACTOR } from "@cordpilot/core";
import { createDb, runMigrations } from "@cordpilot/db";
import { createMcpServer } from "@cordpilot/mcp-server";

// stdout is the MCP channel.
const log = (...args: unknown[]) => console.error("[cordpilot-mcp]", ...args);

const db = createDb();
await runMigrations(db);
const server = createMcpServer({ db, rest: createRest() }, LOCAL_ACTOR, log);
await server.connect(new StdioServerTransport());
log("ready");
