import { CircleAlert, CircleCheck, CircleHelp, CircleX, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import type { StatusDay, StatusReport, StatusState } from "../../../api/src/status";
import { api } from "../api";
import { Page } from "../components/layout";
import { useI18n, type Key } from "../i18n";

const REFRESH_MS = 60_000;
const ICONS = { up: CircleCheck, degraded: CircleAlert, down: CircleX, maintenance: Wrench, unknown: CircleHelp };

const OVERALL: Record<StatusState, Key> = {
  up: "Everything is working",
  degraded: "Some parts are unstable",
  down: "Some parts are down",
  maintenance: "Under maintenance",
  unknown: "Some parts could not be checked",
};
const STATE: Record<StatusState, Key> = {
  up: "Working",
  degraded: "Unstable",
  down: "Down",
  maintenance: "Maintenance",
  unknown: "Unknown",
};
const COMPONENTS: Record<StatusReport["components"][number]["id"], [Key, Key]> = {
  web: ["Website", "This site and the dashboard"],
  mcp: ["MCP", "Where AI clients connect"],
  bot: ["Bot", "DM approvals, tickets, raid protection and more"],
  db: ["Database", "Stores settings and change history"],
};
const SEGMENTS = ["up", "maintenance", "degraded", "down"] as const;

function DayDetail({ day, position }: { day: StatusDay; position: number }) {
  const { t } = useI18n();
  const total = SEGMENTS.reduce((sum, s) => sum + day[s], 0);
  const date = new Date(day.ts * 1000).toLocaleDateString(t.lang, {
    month: "short",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Tokyo",
  });
  const duration = (minutes: number) => {
    const vars = { h: String(Math.floor(minutes / 60)), m: String(minutes % 60) };
    return t(minutes < 60 ? "{m} min" : "{h} h {m} min", vars);
  };
  const uptime = Math.floor(((day.up + day.maintenance) / total) * 10_000) / 100;
  return (
    <div
      role="status"
      className="status-detail"
      style={{ left: `${position}%`, transform: `translateX(-${position}%)` }}
    >
      <p className="flex justify-between gap-6 font-medium">
        {date}
        {total > 0 && <span className="text-muted tabular-nums">{t("{pct}% uptime", { pct: String(uptime) })}</span>}
      </p>
      {total > 0 ? (
        <ul>
          {SEGMENTS.filter((s) => day[s]).map((s) => (
            <li key={s} data-state={s}>
              {t(STATE[s])}
              <span className="ml-auto tabular-nums">{duration(day[s])}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted">{t("No data")}</p>
      )}
    </div>
  );
}

function Bars({ days }: { days: StatusDay[] }) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<number | null>(null);
  const last = days.length - 1;
  const select = (i: number) => setSelected(Math.min(last, Math.max(0, i)));
  const day = selected === null ? undefined : days[selected];
  return (
    <div className="relative mt-4">
      {day && <DayDetail day={day} position={((selected! + 0.5) / days.length) * 100} />}
      <div
        className="status-bars"
        role="group"
        tabIndex={0}
        aria-label={t("Status over the last 90 days")}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          select(Math.floor(((e.clientX - box.left) / box.width) * days.length));
        }}
        onMouseLeave={() => setSelected(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && select(last)}
        onBlur={() => setSelected(null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!step) return;
          e.preventDefault();
          select((selected ?? last) + step);
        }}
      >
        {days.map((d, i) => (
          <span key={d.ts} data-selected={i === selected || undefined}>
            {SEGMENTS.filter((s) => d[s]).map((s) => (
              <i key={s} data-state={s} style={{ flexGrow: d[s] }} />
            ))}
          </span>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11.5px] text-muted">
        <span>{t("90 days ago")}</span>
        <span>{t("Today")}</span>
      </div>
    </div>
  );
}

function Report({ report }: { report: StatusReport }) {
  const { t } = useI18n();
  const Overall = ICONS[report.overall];
  return (
    <>
      <div className="status-overall" data-state={report.overall}>
        <Overall className="size-5 shrink-0" />
        <p className="font-semibold">{t(OVERALL[report.overall])}</p>
        <p className="ml-auto text-[12.5px] text-muted tabular-nums">
          {t("As of {time}", {
            time: new Date(report.checkedAt).toLocaleTimeString(t.lang, { hour: "2-digit", minute: "2-digit" }),
          })}
        </p>
      </div>
      <ul className="mt-6 divide-y divide-border rounded-xl border border-border">
        {report.components.map((c) => {
          const Icon = ICONS[c.state];
          return (
            <li key={c.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <div>
                  <h2 className="text-[15px] font-semibold">{t(COMPONENTS[c.id][0])}</h2>
                  <p className="mt-0.5 text-[13px] text-muted">{t(COMPONENTS[c.id][1])}</p>
                </div>
                <div className="flex items-center gap-4 text-[13px]">
                  {c.uptime !== null && (
                    <span className="text-muted tabular-nums">{t("{pct}% uptime", { pct: String(c.uptime) })}</span>
                  )}
                  <span className="status-state" data-state={c.state}>
                    <Icon className="size-4" />
                    {t(STATE[c.state])}
                  </span>
                </div>
              </div>
              {c.days.length > 0 && <Bars days={c.days} />}
            </li>
          );
        })}
      </ul>
      <ul className="status-legend">
        {SEGMENTS.map((state) => (
          <li key={state} data-state={state}>
            {t(STATE[state])}
          </li>
        ))}
        <li data-state="unknown">{t("No data")}</li>
      </ul>
      <p className="mt-6 text-[13px] leading-relaxed text-muted">
        {t("If this site does not open, check the monitoring page, which runs on another server.")}{" "}
        <a href={report.source} className="md-link">
          {new URL(report.source).host}
        </a>
      </p>
    </>
  );
}

export function Status() {
  const { t } = useI18n();
  const [report, setReport] = useState<StatusReport | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const load = () =>
      api.status().then(
        (r) => {
          setReport(r);
          setFailed(false);
        },
        () => {
          setReport(null);
          setFailed(true);
        },
      );
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    document.title = `${t("Service status")} · CordPilot`;
    return () => {
      document.title = "CordPilot";
    };
  }, [t]);
  return (
    <Page>
      <div className="mx-auto max-w-[840px] px-5 py-16 sm:px-8">
        <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.02em]">{t("Service status")}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          {t("Whether CordPilot is working right now, and the last 90 days. Checked every minute from another server.")}
        </p>
        <div className="mt-9 min-h-60">
          {report && <Report report={report} />}
          {failed && (
            <p className="rounded-xl border border-border p-5 text-[14px]">{t("Could not load the status.")}</p>
          )}
        </div>
      </div>
    </Page>
  );
}
