import { GuildReads, guildReads, useGuildReads, useRead, useServers } from "./dashboard/reads";
import { Pending } from "./dashboard/Pending";
import { ChevronRight, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router";
import { ApiError, guildApi, type Detail, type Overview } from "../api";
import { useI18n } from "../i18n";
import { OperationView, Pager, Rows, type Execute } from "./dashboard/Operations";
import { Summary } from "./dashboard/Overview";
import { ApprovalSettings } from "./dashboard/ApprovalSettings";
import { sections, isEditor } from "./dashboard/sections";
import { PageHeader, Shell } from "./dashboard/Shell";
import { ServerIcon } from "./dashboard/Navigation";
import { Management } from "./dashboard/Management";
import { Stats } from "./dashboard/Stats";
import { Tickets } from "./dashboard/Tickets";

export function GuildPage() {
  const { guildId = "", section = "" } = useParams();
  if (!/^\d{1,20}$/.test(guildId) || !sections.some(([key]) => key === section))
    return <Navigate to="/dashboard" replace />;
  return <Server key={guildId} id={guildId} section={section} />;
}

function Server({ id, section }: { id: string; section: string }) {
  const [reads] = useState(() => guildReads(id));
  return (
    <GuildReads.Provider value={reads}>
      <Guild id={id} section={section} />
    </GuildReads.Provider>
  );
}

const backLabel = (section: string, ja: boolean) => {
  const entry = sections.find(([key]) => key === section)!;
  return ja ? `${entry[1]}に戻る` : `Back to ${entry[2]}`;
};
const pageNumber = (value: string | null) => (value && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1);

function useOperations(id: string, section: string) {
  const [params, navigate] = useSearchParams();
  const selected = params.get("op") ?? "";
  const page = section === "history" ? pageNumber(params.get("page")) : 1;
  const part = pageNumber(params.get("part"));
  const reads = useGuildReads();
  const [version, refresh] = useState(0);
  const [revision, update] = useState(0);
  const overview = useRead(reads.overview, !section && !selected ? 0 : page, revision, section);
  const data = overview.data;
  const [result, setDetail] = useState<{ part: number; op: Detail; revision: number }>();
  const detail = result?.part === part && result.op.id === selected ? result.op : undefined;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(0);
  const [notice, setNotice] = useState<{ id: string; section: string; text: string }>();
  const sync = () => {
    reads.clear();
    update((v) => v + 1);
  };
  const reload = () => {
    sync();
    refresh((v) => v + 1);
  };
  const fail = (e: unknown) => setError(e instanceof ApiError ? e.status : 500);
  const go = (op: string, nextPage = page, nextPart = 1) => {
    navigate({
      ...(op && { op }),
      ...(nextPage > 1 && { page: String(nextPage) }),
      ...(nextPart > 1 && { part: String(nextPart) }),
    });
  };
  useEffect(() => {
    setNotice((old) => (old?.id === selected && old.section === section ? old : undefined));
    setError(0);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [selected, section, page, part]);
  useEffect(() => {
    if (!selected) {
      setDetail(undefined);
      return;
    }
    let live = true;
    setError(0);
    guildApi(id)
      .detail(selected, part)
      .then(
        (op) => {
          if (live) setDetail({ op, part, revision });
        },
        (e) => {
          if (live) fail(e);
        },
      );
    return () => {
      live = false;
    };
  }, [id, selected, part, revision]);
  const refreshing = overview.pending || (!!selected && (!detail || result?.revision !== revision));
  useEffect(() => {
    if (
      error ||
      overview.error ||
      busy ||
      refreshing ||
      !(detail?.status === "applying" || data?.history.some((row) => row.status === "applying"))
    )
      return;
    const timer = setTimeout(sync, 4000);
    return () => clearTimeout(timer);
  }, [detail, data, busy, error, overview.error, refreshing]);
  const planned = (op: string) => {
    reads.overview.clear();
    update((v) => v + 1);
    go(op, 1);
  };
  const execute: Execute = async (task) => {
    setBusy(true);
    try {
      const result = await task();
      const next = result.operationId ?? selected;
      setNotice({ id: next, section, text: result.reason ?? "" });
      sync();
      if (next !== selected) go(next, 1);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  return {
    data,
    detail,
    selected,
    page,
    part,
    version,
    error: error || overview.error,
    busy,
    refreshing,
    notice,
    execute,
    go,
    planned,
    reload,
  };
}

function Guild({ id, section }: { id: string; section: string }) {
  const state = useOperations(id, section);
  const { data, error, selected, busy } = state;
  const { lang, t, operationLabel } = useI18n();
  const ja = lang === "ja";
  const base = "/dashboard/" + id;
  const entry = sections.find(([key]) => key === section)!;
  const title = entry[ja ? 1 : 2];
  const { data: guilds } = useServers();
  const guild = guilds?.find((g) => g.id === id) ?? (data && { id, name: data.server.name });
  if (error === 401)
    return <Navigate to={"/login?next=" + encodeURIComponent(location.pathname + location.search)} replace />;
  const overview = !section && !selected;
  return (
    <Shell guild={guild || { id, name: "" }} section={section} pending={data?.pending.length}>
      <PageHeader
        title={
          overview && guild ? (
            <span className="flex items-center gap-3">
              <ServerIcon guild={guild} />
              <span className="truncate">{guild.name}</span>
            </span>
          ) : (
            title
          )
        }
        lead={
          overview && data ? (
            <Link to={base + "/settings"} className="inline-flex items-center gap-1.5 hover:text-text">
              {operationLabel("approval_mode")}: {operationLabel(data.mode)}
              <ChevronRight size={14} />
            </Link>
          ) : (
            entry[ja ? 4 : 5]
          )
        }
      >
        <button
          className="icon-button"
          title={ja ? "最新の状態に更新" : "Refresh"}
          aria-label={ja ? "最新の状態に更新" : "Refresh"}
          disabled={busy || (!error && state.refreshing)}
          data-refresh
          onClick={() => state.reload()}
        >
          <RefreshCw size={15} className={state.refreshing ? "motion-safe:animate-spin" : ""} />
        </button>
      </PageHeader>
      {error ? (
        <div role="alert" className="notice danger">
          <p>
            {error === 429
              ? t("common.rateLimit")
              : error === 403
                ? ja
                  ? "このサーバーを管理する権限が確認できませんでした。Discordで「サーバー管理」権限があるか確認してください。"
                  : "We couldn't confirm that you can manage this server. Check that you have Manage Server in Discord."
                : t("common.error")}
          </p>
          <Link className="font-medium underline" to={selected ? location.pathname : "/dashboard"}>
            {selected ? title : t("dash.servers")}
          </Link>
        </div>
      ) : (
        <>
          {state.notice?.text && (
            <p role="status" className="notice mb-5 whitespace-pre-line">
              {state.notice.text}
            </p>
          )}
          <Section id={id} section={section} state={state} data={data} base={base} />
        </>
      )}
    </Shell>
  );
}

function Section({
  id,
  section,
  state,
  data,
  base,
}: {
  id: string;
  section: string;
  state: ReturnType<typeof useOperations>;
  data?: Overview;
  base: string;
}) {
  const { selected, page, part, go, detail, busy, execute } = state;
  const { lang } = useI18n();
  const client = guildApi(id);
  if (selected)
    return detail?.id === selected ? (
      <OperationView
        op={detail}
        client={client}
        execute={execute}
        busy={busy || state.refreshing}
        close={() => go("")}
        back={backLabel(section, lang === "ja")}
        page={part}
        change={(n) => go(selected, page, n)}
      />
    ) : (
      <Pending />
    );
  if (section === "tickets") return <Tickets id={id} version={state.version} onPlan={state.planned} />;
  if (section === "stats") return <Stats version={state.version} />;
  if (isEditor(section))
    return <Management key={section} section={section} id={id} version={state.version} go={state.planned} />;
  if (!data) return <Pending />;
  switch (section) {
    case "approvals":
      return <Rows pending rows={data.pending} path={base + "/approvals"} />;
    case "history":
      return (
        <>
          <Rows rows={data.history} path={base + "/history?page=" + page} />
          <Pager page={page} more={data.more} change={(n) => go("", n)} />
        </>
      );
    case "settings":
      return (
        <ApprovalSettings
          mode={data.mode}
          busy={busy || state.refreshing}
          save={(mode) => execute(() => client.mode(mode))}
        />
      );
    case "":
      return <Summary data={data} base={base} />;
  }
}
