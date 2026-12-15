import { ask } from "../../components/confirm";
import { Preview } from "./messages/Preview";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock3,
  Loader,
  Undo2,
} from "lucide-react";
import { Link } from "react-router";
import type { guildApi, Detail, Operation } from "../../api";
import { Button } from "../../components/ui";
import { useI18n } from "../../i18n";

export function useLabels() {
  const { lang, operationLabel } = useI18n();
  const ja = lang === "ja";
  return {
    ja,
    label: operationLabel,
    date: (value: string) => new Date(value).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" }),
  };
}

export function Pager({ page, more, change }: { page: number; more: boolean; change: (n: number) => void }) {
  const { ja } = useLabels();
  if (!more && page === 1) return null;
  return (
    <div className="mt-3 flex items-center gap-4 text-sm">
      <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => change(page - 1)}>
        {ja ? "前へ" : "Previous"}
      </Button>
      {page}
      <Button variant="secondary" size="sm" disabled={!more} onClick={() => change(page + 1)}>
        {ja ? "次へ" : "Next"}
      </Button>
    </div>
  );
}

const TONES: Record<string, string> = {
  applied: "ok",
  awaiting_approval: "warn",
  planned: "warn",
  applying: "info",
  failed: "danger",
  declined: "danger",
};

export function Status({ status }: { status: string }) {
  const { label } = useLabels();
  const Icon =
    status === "applied"
      ? CircleCheck
      : status === "awaiting_approval" || status === "planned"
        ? Clock3
        : status === "applying"
          ? Loader
          : ["failed", "declined"].includes(status)
            ? CircleX
            : CircleDashed;
  return (
    <span className="status" data-tone={TONES[status] ?? "muted"}>
      <Icon size={13} strokeWidth={2.2} className={status === "applying" ? "motion-safe:animate-spin" : ""} />
      {label(status)}
    </span>
  );
}

export function Rows({ rows, path, pending = false }: { rows: Operation[]; path: string; pending?: boolean }) {
  const { ja, label, date } = useLabels();
  if (!rows.length)
    return (
      <p className="empty panel">
        {pending
          ? ja
            ? "承認待ちの変更はありません"
            : "No pending approvals"
          : ja
            ? "まだ操作はありません。変更を適用するとここに記録されます。"
            : "No operations yet. Applied changes will be listed here."}
      </p>
    );
  return (
    <div className="records">
      <div className="record record-head">
        <span>{ja ? "操作" : "Operation"}</span>
        <span>{ja ? "依頼元" : "Source"}</span>
        <span>{ja ? "状態" : "Status"}</span>
        <span>{pending ? (ja ? "承認期限" : "Expires") : ja ? "日時" : "Created"}</span>
      </div>
      {rows.map((op) => {
        const stamp = date(pending && op.approvalExpiresAt ? op.approvalExpiresAt : op.createdAt);
        return (
          <Link key={op.id} className="record" to={path + (path.includes("?") ? "&" : "?") + "op=" + op.id}>
            <span className="font-medium">
              {label(op.kind)}
              <small className="block font-normal text-muted sm:hidden">
                {label(op.source)} · {stamp}
              </small>
            </span>
            <span>{label(op.source)}</span>
            <span>
              <Status status={op.status} />
            </span>
            <span>{stamp}</span>
            <ChevronRight size={15} />
          </Link>
        );
      })}
    </div>
  );
}

type Change = { sign: string; text: string; details: string[] };
type Block = { kind: "heading" | "error" | "warning"; text: string } | { kind: "change"; change: Change };
function parsePreview(preview: string) {
  const blocks: Block[] = [];
  let current: Change | undefined;
  for (const line of preview.split("\n")) {
    if (!line.trim() || line.startsWith("サーバー: ")) continue;
    const detail = /^\s/.test(line) || /^[+-] 権限 /.test(line);
    if (detail && current) current.details.push(line.trim());
    else if (line.startsWith("[エラー]")) blocks.push({ kind: "error", text: line.slice(5).trim() });
    else if (line.startsWith("[注意]")) blocks.push({ kind: "warning", text: line.slice(4).trim() });
    else if (/^(変更|危険な変更|その他) \d+件/.test(line) || line === "変更はありません。")
      blocks.push({ kind: "heading", text: line.replace(/:$/, "") });
    else {
      const sign = "+~-↕".includes(line[0]!) && line[1] === " " ? line[0]! : "";
      current = { sign, text: sign ? line.slice(2) : line, details: [] };
      blocks.push({ kind: "change", change: current });
    }
  }
  return blocks;
}
const SIGNS: Record<string, [string, string, string]> = {
  "+": ["追加", "Add", "ok"],
  "~": ["変更", "Change", "warn"],
  "-": ["削除", "Remove", "danger"],
  "↕": ["並び替え", "Reorder", "info"],
};
function PlanChanges({ preview, ja }: { preview: string; ja: boolean }) {
  return (
    <div className="plan-changes">
      {parsePreview(preview).map((b, i) =>
        b.kind === "change" ? (
          <div key={i} className="plan-change" data-sign={b.change.sign || undefined}>
            {SIGNS[b.change.sign] && (
              <span className="status" data-tone={SIGNS[b.change.sign]![2]}>
                {SIGNS[b.change.sign]![ja ? 0 : 1]}
              </span>
            )}
            <div className="min-w-0">
              <p className="font-medium">{b.change.text}</p>
              {b.change.details.length > 0 && (
                <ul>
                  {b.change.details.map((d, j) => (
                    <li key={j}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : b.kind === "heading" ? (
          <p key={i} className="plan-heading">
            {b.text}
          </p>
        ) : (
          <p key={i} className={"notice " + (b.kind === "error" ? "danger" : "warn")}>
            {b.text}
          </p>
        ),
      )}
    </div>
  );
}

type Client = ReturnType<typeof guildApi>;
export type Execute = (task: () => Promise<{ status: string; reason?: string; operationId?: string }>) => void;

export function OperationView({
  op,
  client,
  execute,
  busy,
  close,
  back,
  page,
  change,
}: {
  op: Detail;
  client: Client;
  execute: Execute;
  busy: boolean;
  close: () => void;
  back: string;
  page: number;
  change: (page: number) => void;
}) {
  const { ja, label, date } = useLabels();
  const pending = op.status === "awaiting_approval";
  const expired = !op.approvalExpiresAt || Date.parse(op.approvalExpiresAt) <= Date.now();
  const mode = op.kind === "approval_mode";
  const confirm = async (q: Parameters<typeof ask>[0], fn: Parameters<Execute>[0]) => {
    if (await ask(q)) execute(fn);
  };
  const revert = () =>
    execute(async () => {
      const result = await client.revert(op.id);
      return {
        status: "planned",
        operationId: result.operationId ?? undefined,
        reason: [!result.operationId && result.preview, ...result.notes].filter(Boolean).join("\n"),
      };
    });
  const action =
    pending && !expired ? (
      <div className="callout warn">
        <p>
          {mode
            ? ja
              ? "承認モードを緩める変更は、DiscordのDMで承認してください。"
              : "Approve less restrictive settings in your Discord DMs."
            : ja
              ? `この変更はあなたの承認を待っています。期限: ${date(op.approvalExpiresAt!)}`
              : `This change is waiting for your approval until ${date(op.approvalExpiresAt!)}.`}
        </p>
        <div className="flex flex-wrap gap-2">
          {!mode && (
            <Button
              disabled={busy}
              onClick={() =>
                confirm(
                  {
                    title: ja ? "承認して適用しますか？" : "Approve and apply?",
                    body: ja
                      ? "この変更はすぐにDiscordへ反映されます。"
                      : "The change is applied to Discord right away.",
                    action: ja ? "承認して適用" : "Approve and apply",
                  },
                  () => client.decision(op.id, true),
                )
              }
            >
              <Check size={15} />
              {ja ? "承認して適用" : "Approve and apply"}
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              confirm(
                {
                  title: ja ? "この変更を却下しますか？" : "Decline this change?",
                  body: ja ? "サーバーには何も反映されません。" : "Nothing is changed on the server.",
                  action: ja ? "却下する" : "Decline",
                  danger: true,
                },
                () => client.decision(op.id, false),
              )
            }
          >
            {ja ? "却下" : "Decline"}
          </Button>
        </div>
      </div>
    ) : pending ? (
      <p className="notice">
        {ja
          ? "承認期限が切れました。必要な場合は、もう一度変更案を作ってください。"
          : "Approval expired. Create the plan again if you still need it."}
      </p>
    ) : op.status === "planned" ? (
      <div className="callout apply-callout">
        <p>
          <strong className="block">{ja ? "まだ適用していません" : "Not applied yet"}</strong>
          {ja
            ? "下の内容でよければ適用してください。適用した後も、操作履歴から取り消せます。"
            : "Apply if the changes below look right. You can revert it later from History."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              confirm(
                {
                  title: ja ? "この変更案を破棄しますか？" : "Discard this plan?",
                  body: ja
                    ? "サーバーには何も反映されません。破棄した変更案は元に戻せません。"
                    : "Nothing is changed on the server. This can't be undone.",
                  action: ja ? "破棄する" : "Discard",
                  danger: true,
                },
                () => client.discard(op.id),
              )
            }
          >
            {ja ? "破棄" : "Discard"}
          </Button>
          <Button disabled={busy} onClick={() => execute(() => client.apply(op.id))}>
            <Check size={15} />
            {ja ? "適用する" : "Apply"}
          </Button>
        </div>
      </div>
    ) : op.status === "applied" || op.status === "discarded" ? (
      <div className={"callout " + (op.status === "applied" ? "ok" : "neutral")}>
        <p>
          <strong className="block">
            {op.status === "applied"
              ? ja
                ? "Discordに反映しました"
                : "Applied to Discord"
              : ja
                ? "変更案を破棄しました"
                : "Plan discarded"}
          </strong>
          {op.status === "applied"
            ? ja
              ? "問題があれば「元に戻す」から取り消せます。取り消す内容を確認してから適用します。"
              : "Use Undo if something is wrong. You review the revert before it runs."
            : ja
              ? "サーバーには何も反映していません。"
              : "Nothing was changed on the server."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={close}>
            <ArrowLeft size={15} />
            {back}
          </Button>
          {op.status === "applied" && (
            <Button variant="ghost" disabled={busy} onClick={revert}>
              <Undo2 size={15} />
              {ja ? "元に戻す" : "Undo"}
            </Button>
          )}
        </div>
      </div>
    ) : null;
  return (
    <div className="min-w-0 space-y-6 text-sm">
      <button onClick={close} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-text">
        <ArrowLeft size={14} />
        {back}
      </button>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">
            {op.revertOf ? (ja ? "取り消し: " : "Revert: ") + label(op.kind) : label(op.kind)}
          </h2>
          <Status status={op.status} />
        </div>
        <p className="text-[13px] text-muted">
          {[date(op.createdAt), op.source && label(op.source)].filter(Boolean).join(" · ")} ·{" "}
          <span className="font-mono text-xs">{op.id}</span>
        </p>
      </div>
      {action}
      {op.error && <p className="notice danger">{op.error}</p>}
      {op.publication && (
        <div className="space-y-3">
          <Preview value={op.publication} ja={ja} />
          <Link
            className="link inline-block text-[13px]"
            to={"/dashboard/" + location.pathname.split("/")[2] + "/messages?from=" + op.id}
          >
            {ja ? "エディタで開いて修正" : "Open in editor"}
          </Link>
        </div>
      )}
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h3 className="font-semibold">{ja ? "変更内容" : "Changes"}</h3>
          {op.progress.total > 0 && ["applying", "applied", "failed"].includes(op.status) && (
            <span className="text-[13px] text-muted tabular-nums">
              {ja ? "完了" : "Done"} {op.progress.done} / {op.progress.total}
            </span>
          )}
        </div>
        <PlanChanges preview={op.preview} ja={ja} />
      </section>
      <Pager page={page} more={page < op.previewPages} change={change} />
      {op.outputs.length > 0 && (
        <ul className="space-y-1.5">
          {op.outputs.map((v, i) => (
            <li key={i}>{v}</li>
          ))}
        </ul>
      )}
      {op.status === "failed" && (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
          <Button variant="secondary" disabled={busy} onClick={revert}>
            <Undo2 size={15} />
            {ja ? "取り消し案を作る" : "Prepare a revert"}
          </Button>
          <span className="text-[13px] text-muted">
            {ja
              ? "途中まで反映された変更を元に戻します。内容を確認してから適用します。"
              : "Undo the partly applied changes. You review it before it runs."}
          </span>
        </div>
      )}
    </div>
  );
}
