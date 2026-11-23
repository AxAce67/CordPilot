import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  applyOperation,
  createRest,
  exportSpec,
  fetchSnapshot,
  listBotGuilds,
  listOperations,
  planServerSpec,
  ServerSpecSchema,
  type Actor,
  type Ctx,
} from "@cordpilot/core";
import { createDb, runMigrations } from "@cordpilot/db";
import { z } from "zod";

// stdout is the MCP channel.
const log = (...args: unknown[]) => console.error("[cordpilot-mcp]", ...args);

const db = createDb();
await runMigrations(db);
const ctx: Ctx = { db, rest: createRest() };
const actor: Actor = { userId: null, source: "mcp" };

const server = new McpServer({ name: "cordpilot", version: "0.1.0" });

const text = (t: string, isError = false) => ({ content: [{ type: "text" as const, text: t }], isError });
const json = (v: unknown) => JSON.stringify(v, null, 2);

function tool<A>(fn: (args: A) => Promise<ReturnType<typeof text>>) {
  return async (args: A) => {
    try {
      return await fn(args);
    } catch (e) {
      log(e);
      if (e instanceof z.ZodError) return text(`入力が不正です:\n${z.prettifyError(e)}`, true);
      return text(`エラー: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  };
}

const guildId = z.string().regex(/^\d{17,20}$/).describe("Discord server (guild) ID");

server.registerTool(
  "list_guilds",
  {
    title: "List servers",
    description: "List the Discord servers the CordPilot bot is in.",
    annotations: { readOnlyHint: true },
  },
  tool(async () => text(json(await listBotGuilds(ctx.rest)))),
);

server.registerTool(
  "get_server_structure",
  {
    title: "Get server structure",
    description:
      "Return the current roles, categories, channels and permission overwrites of a server as a ServerSpec. " +
      "Use it as the starting point: edit the parts you want to change and pass them to plan_server_changes.",
    inputSchema: { guild_id: guildId },
    annotations: { readOnlyHint: true },
  },
  tool(async ({ guild_id }) => text(json(exportSpec(await fetchSnapshot(ctx.rest, guild_id))))),
);

server.registerTool(
  "plan_server_changes",
  {
    title: "Plan server changes",
    description:
      "Compute (but do not apply) the changes needed to make the server match a ServerSpec. " +
      "Only declared roles/channels are managed; others are untouched. Nothing is deleted unless listed in `delete`. " +
      "Entries with `id` match that exact role/channel (a different `name` renames it); keep the ids from get_server_structure. " +
      "`overwrites` on a channel replaces all its role overwrites. Returns a preview and an operation_id. " +
      "Show the preview to the user and get their confirmation before calling apply_server_changes.",
    inputSchema: { guild_id: guildId, spec: ServerSpecSchema },
    annotations: { readOnlyHint: true },
  },
  tool(async ({ guild_id, spec }) => {
    const r = await planServerSpec(ctx, actor, guild_id, spec);
    const applicable = r.plan.steps.length > 0 && !r.plan.issues.some((i) => i.level === "error");
    return text(
      `${r.preview}\n\n` +
        (applicable
          ? `operation_id: ${r.operationId}\nユーザーの承認を得てから apply_server_changes を呼んでください。`
          : "この計画は適用できません。"),
    );
  }),
);

server.registerTool(
  "apply_server_changes",
  {
    title: "Apply server changes",
    description:
      "Apply a planned operation. Only call this after the user has reviewed the preview and explicitly approved it. " +
      "Rejected if the server changed since planning.",
    inputSchema: { operation_id: z.string().uuid() },
    annotations: { destructiveHint: true },
  },
  tool(async ({ operation_id }) => {
    const r = await applyOperation(ctx, actor, operation_id);
    if (r.status === "rejected") return text(`適用しませんでした: ${r.reason}${r.preview ? `\n\n現在の差分:\n${r.preview}` : ""}`, true);
    const failed = r.result.results.find((x) => !x.ok);
    if (r.status === "failed")
      return text(
        `${r.result.results.length - 1}件適用後、${failed!.index + 1}件目で失敗しました: ${failed!.error}\n` +
          "途中までの変更はDiscordに反映済みです。get_server_structure で現状を確認してください。",
        true,
      );
    return text(`${r.result.results.length}件の変更を適用しました。`);
  }),
);

server.registerTool(
  "list_operations",
  {
    title: "List operation history",
    description: "Show recent planned/applied operations for a server.",
    inputSchema: { guild_id: guildId, limit: z.number().int().min(1).max(100).default(20) },
    annotations: { readOnlyHint: true },
  },
  tool(async ({ guild_id, limit }) => text(json(await listOperations(ctx, guild_id, limit)))),
);

await server.connect(new StdioServerTransport());
log("ready");
