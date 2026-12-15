import {
  approvalModes,
  getApprovalMode,
  getOperation,
  listOperations,
  revertOperation,
  setApprovalMode,
  startApply,
  waitForOperation,
  t,
} from "@cordpilot/core";
import { z } from "zod";
import { guildId, json, text, type Kit } from "./kit";

const APPLY_WAIT_MS = 25_000;

function describeOperation(op: Awaited<ReturnType<typeof getOperation>>): [string, boolean] {
  const { done, total } = op.progress;
  switch (op.status) {
    case "applied":
      return [[t("Changes applied: {total}", { total }), ...op.outputs].join("\n"), false];
    case "awaiting_approval":
      return [t("Waiting for approval by DM (expires: {time}).", { time: op.approvalExpiresAt }), false];
    case "declined":
      return [t("It was declined in the DM. Nothing was applied."), true];
    case "applying":
      return [
        t(
          "Still applying ({done} of {total} done). Discord's rate limits make this slow. Check the progress with get_operation.",
          { done, total },
        ),
        false,
      ];
    case "failed":
      return [
        [
          t("Failed after {done} of {total} changes: {error}", { done, total, error: op.error }),
          t("The changes made so far are on Discord. Undo them with revert_operation."),
          ...op.outputs,
        ].join("\n"),
        true,
      ];
    default:
      return [t("Status: {status}", { status: op.status }), false];
  }
}

export function registerOperationTools({ server, ctx, actor, tool, planned }: Kit) {
  server.registerTool(
    "apply_changes",
    {
      title: "Apply changes",
      description:
        "Apply an operation returned by a plan_* tool, revert_operation or set_approval_mode. " +
        "Depending on the server's approval mode, the user may have to approve it in a Discord DM first; the AI cannot approve it. Only call this after the user has reviewed the preview and explicitly approved it. " +
        "Rejected if the server changed since planning.",
      inputSchema: { operation_id: z.string().uuid() },
      annotations: { destructiveHint: true },
    },
    tool(async ({ operation_id }) => {
      const started = await startApply(ctx, actor, operation_id);
      if (started.status === "rejected")
        return text(
          t("Not applied: {reason}{diff}", {
            reason: started.reason,
            diff: started.preview ? `\n\n${t("Current differences:\n{preview}", { preview: started.preview })}` : "",
          }),
          true,
        );
      if (started.status === "awaiting_approval")
        return text(
          t(
            'Waiting for approval by DM. It is applied when the user presses "Approve and apply" in the Discord DM (expires: {time}).',
            { time: started.expiresAt },
          ) +
            " " +
            t("Check the result with get_operation."),
        );
      return text(...describeOperation(await waitForOperation(ctx, actor, operation_id, APPLY_WAIT_MS)));
    }),
  );

  server.registerTool(
    "revert_operation",
    {
      title: "Revert an operation",
      description:
        "Plan (but do not apply) undoing an applied or partially failed operation: only what that operation changed is restored, " +
        "later changes by others are left alone. Some things cannot be undone (kicks, deleted messages or emojis) and are listed. " +
        "Show the preview and get confirmation before calling apply_changes with the returned operation_id.",
      inputSchema: { operation_id: z.string().uuid() },
      annotations: { readOnlyHint: true },
    },
    tool(async ({ operation_id }) => {
      const r = await revertOperation(ctx, actor, operation_id);
      const notes = r.notes.length
        ? `\n\n${t("Can't be undone:\n{notes}", { notes: r.notes.map((n) => `- ${n}`).join("\n") })}`
        : "";
      if (!r.operationId || !r.plan) return text(`${r.preview}${notes}`);
      return text(`${planned(r as Parameters<typeof planned>[0]).content[0]!.text}${notes}`);
    }),
  );

  server.registerTool(
    "get_operation",
    {
      title: "Get operation status",
      description:
        "Status and progress of an operation (use it to follow an apply that is still running), with its preview and outputs.",
      inputSchema: {
        operation_id: z.string().uuid(),
        page: z.number().int().min(1).default(1).describe("Page of the full preview (200 lines each)"),
      },
      annotations: { readOnlyHint: true },
    },
    tool(async ({ operation_id, page }) => {
      const op = await getOperation(ctx, actor, operation_id, page);
      const [summary, isError] = describeOperation(op);
      return text(`${summary}\n\n${op.preview ?? ""}`, isError);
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
    tool(async ({ guild_id, limit }) => text(json(await listOperations(ctx, actor, guild_id, limit)))),
  );

  server.registerTool(
    "get_approval_mode",
    {
      title: "Get approval mode",
      description:
        "Approval mode for your requests on this server: readonly = you can read and plan but apply_changes is refused, always = every " +
        "change needs DM approval, auto = only high-impact changes (deletions, bans, permission changes, posts, ...) need DM approval, " +
        "off = full access without DM approval.",
      inputSchema: { guild_id: guildId },
      annotations: { readOnlyHint: true },
    },
    tool(async ({ guild_id }) =>
      text(t("Approval mode: {mode}", { mode: await getApprovalMode(ctx, actor, guild_id) })),
    ),
  );

  server.registerTool(
    "set_approval_mode",
    {
      title: "Set approval mode",
      description:
        "Change the approval mode. Making it stricter takes effect immediately. Making it looser returns an operation_id that must be " +
        "applied with apply_changes and is always approved by the user in a Discord DM.",
      inputSchema: { guild_id: guildId, mode: z.enum(approvalModes) },
    },
    tool(async ({ guild_id, mode }) => {
      const r = await setApprovalMode(ctx, actor, guild_id, mode);
      if (r.applied) return text(t("Changed the approval mode from {from} to {to}.", { from: r.from, to: r.mode }));
      return text(
        t(
          "Loosening the approval mode ({from} → {to}) needs approval by DM.\noperation_id: {operationId}\nCall apply_changes to send the approval DM.",
          { from: r.from, to: r.mode, operationId: r.operationId },
        ),
      );
    }),
  );
}
