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
import { lookup, useI18n, type Key, type T } from "../../i18n";
import { OPERATION } from "./labels";

export function useLabels() {
  const { t } = useI18n();
  return {
    t,
    label: (key: string) => lookup(t, OPERATION, key),
    date: (value: string) => new Date(value).toLocaleString(t.lang, { dateStyle: "medium", timeStyle: "short" }),
  };
}

export function Pager({ page, more, change }: { page: number; more: boolean; change: (n: number) => void }) {
  const { t } = useLabels();
  if (!more && page === 1) return null;
  return (
    <div className="mt-3 flex items-center gap-4 text-sm">
      <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => change(page - 1)}>
        {t("Previous")}
      </Button>
      {page}
      <Button variant="secondary" size="sm" disabled={!more} onClick={() => change(page + 1)}>
        {t("Next")}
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
  const { t, label, date } = useLabels();
  if (!rows.length)
    return (
      <p className="empty panel">
        {pending ? t("No pending approvals") : t("No operations yet. Applied changes will be listed here.")}
      </p>
    );
  return (
    <div className="records">
      <div className="record record-head">
        <span>{t("Operation")}</span>
        <span>{t("Source")}</span>
        <span>{t("Status")}</span>
        <span>{pending ? t("Expires") : t("Created")}</span>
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
    if (!line.trim()) continue;
    const detail = /^\s/.test(line);
    if (detail && current) current.details.push(line.trim());
    else if (line.startsWith("[x] ")) blocks.push({ kind: "error", text: line.slice(4) });
    else if (line.startsWith("[!] ")) blocks.push({ kind: "warning", text: line.slice(4) });
    else if (line.startsWith("# ")) blocks.push({ kind: "heading", text: line.slice(2) });
    else {
      const sign = "+~-↕".includes(line[0]!) && line[1] === " " ? line[0]! : "";
      current = { sign, text: sign ? line.slice(2) : line, details: [] };
      blocks.push({ kind: "change", change: current });
    }
  }
  return blocks;
}
const SIGNS: Record<string, [Key, string]> = {
  "+": ["Added", "ok"],
  "~": ["Changed", "warn"],
  "-": ["Remove", "danger"],
  "↕": ["Reorder", "info"],
};
function PlanChanges({ preview, t }: { preview: string; t: T }) {
  return (
    <div className="plan-changes">
      {parsePreview(preview).map((b, i) =>
        b.kind === "change" ? (
          <div key={i} className="plan-change" data-sign={b.change.sign || undefined}>
            {SIGNS[b.change.sign] && (
              <span className="status" data-tone={SIGNS[b.change.sign]![1]}>
                {t(SIGNS[b.change.sign]![0])}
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
  const { t, label, date } = useLabels();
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
            ? t("Approve less restrictive settings in your Discord DMs.")
            : t("This change is waiting for your approval until {date}.", { date: date(op.approvalExpiresAt!) })}
        </p>
        <div className="flex flex-wrap gap-2">
          {!mode && (
            <Button
              disabled={busy}
              onClick={() =>
                confirm(
                  {
                    title: t("Approve and apply?"),
                    body: t("The change is applied to Discord right away."),
                    action: t("Approve and apply"),
                  },
                  () => client.decision(op.id, true),
                )
              }
            >
              <Check size={15} />
              {t("Approve and apply")}
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              confirm(
                {
                  title: t("Decline this change?"),
                  body: t("Nothing is changed on the server."),
                  action: t("Decline"),
                  danger: true,
                },
                () => client.decision(op.id, false),
              )
            }
          >
            {t("Decline")}
          </Button>
        </div>
      </div>
    ) : pending ? (
      <p className="notice">{t("Approval expired. Create the plan again if you still need it.")}</p>
    ) : op.status === "planned" ? (
      <div className="callout apply-callout">
        <p>
          <strong className="block">{t("Not applied yet")}</strong>
          {t("Apply if the changes below look right. You can revert it later from History.")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              confirm(
                {
                  title: t("Discard this plan?"),
                  body: t("Nothing is changed on the server. This can't be undone."),
                  action: t("Discard"),
                  danger: true,
                },
                () => client.discard(op.id),
              )
            }
          >
            {t("Discard")}
          </Button>
          <Button disabled={busy} onClick={() => execute(() => client.apply(op.id))}>
            <Check size={15} />
            {t("Apply")}
          </Button>
        </div>
      </div>
    ) : op.status === "applied" || op.status === "discarded" ? (
      <div className={"callout " + (op.status === "applied" ? "ok" : "neutral")}>
        <p>
          <strong className="block">{op.status === "applied" ? t("Applied to Discord") : t("Plan discarded")}</strong>
          {op.status === "applied"
            ? t("Use Undo if something is wrong. You review the revert before it runs.")
            : t("Nothing was changed on the server.")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={close}>
            <ArrowLeft size={15} />
            {back}
          </Button>
          {op.status === "applied" && (
            <Button variant="ghost" disabled={busy} onClick={revert}>
              <Undo2 size={15} />
              {t("Undo")}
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
            {op.revertOf ? t("Revert: {change}", { change: label(op.kind) }) : label(op.kind)}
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
          <Preview value={op.publication} t={t} />
          <Link
            className="link inline-block text-[13px]"
            to={"/dashboard/" + location.pathname.split("/")[2] + "/messages?from=" + op.id}
          >
            {t("Open in editor")}
          </Link>
        </div>
      )}
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h3 className="font-semibold">{t("Changes")}</h3>
          {op.progress.total > 0 && ["applying", "applied", "failed"].includes(op.status) && (
            <span className="text-[13px] text-muted tabular-nums">
              {t("Done")} {op.progress.done} / {op.progress.total}
            </span>
          )}
        </div>
        <PlanChanges preview={op.preview} t={t} />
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
            {t("Prepare a revert")}
          </Button>
          <span className="text-[13px] text-muted">
            {t("Undo the partly applied changes. You review it before it runs.")}
          </span>
        </div>
      )}
    </div>
  );
}
