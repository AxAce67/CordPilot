import {
  AccessDenied,
  IntentRequired,
  redactSecrets,
  safeFailure,
  type Actor,
  type Ctx,
  type planServerSpec,
  t,
} from "@cordpilot/core";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

type ToolResult = { content: { type: "text"; text: string }[]; isError: boolean };

export const text = (t: string, isError = false): ToolResult => ({
  content: [{ type: "text", text: redactSecrets(t) }],
  isError,
});
export const json = (v: unknown) => JSON.stringify(v, null, 2);
export const guildId = z
  .string()
  .regex(/^\d{17,20}$/)
  .describe("Discord server (guild) ID");

export function createKit(server: McpServer, ctx: Ctx, actor: Actor, log: (e: unknown) => void) {
  const tool =
    <A>(fn: (args: A) => Promise<ToolResult>) =>
    async (args: A) => {
      try {
        return await fn(args);
      } catch (e) {
        if (e instanceof z.ZodError)
          return text(t("The input is not valid:\n{issues}", { issues: z.prettifyError(e) }), true);
        if (e instanceof AccessDenied || e instanceof IntentRequired)
          return text(t("No access: {message}", { message: e.message }), true);
        log(safeFailure(e));
        return text(safeFailure(e), true);
      }
    };
  const planned = (r: Awaited<ReturnType<typeof planServerSpec>>) => {
    const applicable = r.plan.steps.length > 0 && !r.plan.issues.some((i) => i.level === "error");
    return text(
      `${r.preview}\n\n` +
        (applicable
          ? t("operation_id: {operationId}\nGet the user's approval before calling apply_changes.", {
              operationId: r.operationId,
            })
          : t("This plan can't be applied.")),
    );
  };
  return { server, ctx, actor, tool, planned };
}

export type Kit = ReturnType<typeof createKit>;
