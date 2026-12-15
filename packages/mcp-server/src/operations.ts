import {
  approvalModes,
  getApprovalMode,
  getOperation,
  listOperations,
  revertOperation,
  setApprovalMode,
  startApply,
  waitForOperation,
} from "@cordpilot/core";
import { z } from "zod";
import { guildId, json, text, type Kit } from "./kit";

const APPLY_WAIT_MS = 25_000;

function describeOperation(op: Awaited<ReturnType<typeof getOperation>>): [string, boolean] {
  const { done, total } = op.progress;
  switch (op.status) {
    case "applied":
      return [[`${total}件の変更を適用しました。`, ...op.outputs].join("\n"), false];
    case "awaiting_approval":
      return [`DMで承認待ちです（期限: ${op.approvalExpiresAt}）。`, false];
    case "declined":
      return ["DMで却下されました。適用していません。", true];
    case "applying":
      return [
        `適用中です（${done}/${total}件完了）。Discordのレート制限で時間がかかっています。get_operation で進み具合を確認できます。`,
        false,
      ];
    case "failed":
      return [
        [
          `${done}/${total}件適用したところで失敗しました: ${op.error}`,
          "途中までの変更はDiscordに反映済みです。revert_operation で元に戻せます。",
          ...op.outputs,
        ].join("\n"),
        true,
      ];
    default:
      return [`状態: ${op.status}`, false];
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
          `適用しませんでした: ${started.reason}${started.preview ? `\n\n現在の差分:\n${started.preview}` : ""}`,
          true,
        );
      if (started.status === "awaiting_approval")
        return text(
          `DMで承認待ちです。ユーザーがDiscordのDMで「承認して適用」を押すと適用されます（期限: ${started.expiresAt}）。` +
            "結果は get_operation で確認できます。",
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
      const notes = r.notes.length ? `\n\n元に戻せないもの:\n${r.notes.map((n) => `- ${n}`).join("\n")}` : "";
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
    tool(async ({ guild_id }) => text(`承認モード: ${await getApprovalMode(ctx, actor, guild_id)}`)),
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
      if (r.applied) return text(`承認モードを ${r.from} → ${r.mode} に変更しました。`);
      return text(
        `承認モードをゆるくする変更（${r.from} → ${r.mode}）にはDMでの承認が必要です。\noperation_id: ${r.operationId}\napply_changes を呼ぶと承認用のDMが届きます。`,
      );
    }),
  );
}
