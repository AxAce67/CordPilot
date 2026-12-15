import { CircleAlert, CircleCheck, CircleHelp, CircleX, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import type { StatusDay, StatusReport, StatusState } from "../../../api/src/status";
import { api } from "../api";
import { Page } from "../components/layout";
import { useI18n } from "../i18n";

const REFRESH_MS = 60_000;
const ICONS = { up: CircleCheck, degraded: CircleAlert, down: CircleX, maintenance: Wrench, unknown: CircleHelp };

const SEGMENTS = ["up", "maintenance", "degraded", "down"] as const;

function DayDetail({ day, position }: { day: StatusDay; position: number }) {
  const { t, lang } = useI18n();
  const total = SEGMENTS.reduce((sum, s) => sum + day[s], 0);
  const date = new Date(day.ts * 1000).toLocaleDateString(lang, {
    month: "short",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Tokyo",
  });
  const duration = (minutes: number) => {
    const vars = { h: String(Math.floor(minutes / 60)), m: String(minutes % 60) };
    return t(minutes < 60 ? "status.minutes" : "status.hours", vars);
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
        {total > 0 && <span className="text-muted tabular-nums">{t("status.uptime", { pct: String(uptime) })}</span>}
      </p>
      {total > 0 ? (
        <ul>
          {SEGMENTS.filter((s) => day[s]).map((s) => (
            <li key={s} data-state={s}>
              {t(`status.state.${s}`)}
              <span className="ml-auto tabular-nums">{duration(day[s])}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted">{t("status.noData")}</p>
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
        aria-label={t("status.bars")}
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
        <span>{t("status.daysAgo")}</span>
        <span>{t("status.today")}</span>
      </div>
    </div>
  );
}

function Report({ report }: { report: StatusReport }) {
  const { t, lang } = useI18n();
  const Overall = ICONS[report.overall];
  return (
    <>
      <div className="status-overall" data-state={report.overall}>
        <Overall className="size-5 shrink-0" />
        <p className="font-semibold">{t(`status.overall.${report.overall}`)}</p>
        <p className="ml-auto text-[12.5px] text-muted tabular-nums">
          {t("status.checked", {
            time: new Date(report.checkedAt).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" }),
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
                  <h2 className="text-[15px] font-semibold">{t(`status.${c.id}`)}</h2>
                  <p className="mt-0.5 text-[13px] text-muted">{t(`status.${c.id}.desc`)}</p>
                </div>
                <div className="flex items-center gap-4 text-[13px]">
                  {c.uptime !== null && (
                    <span className="text-muted tabular-nums">{t("status.uptime", { pct: String(c.uptime) })}</span>
                  )}
                  <span className="status-state" data-state={c.state}>
                    <Icon className="size-4" />
                    {t(`status.state.${c.state}`)}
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
            {t(`status.state.${state}`)}
          </li>
        ))}
        <li data-state="unknown">{t("status.noData")}</li>
      </ul>
      <p className="mt-6 text-[13px] leading-relaxed text-muted">
        {t("status.note")}{" "}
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
    document.title = `${t("status.title")} · CordPilot`;
    return () => {
      document.title = "CordPilot";
    };
  }, [t]);
  return (
    <Page>
      <div className="mx-auto max-w-[840px] px-5 py-16 sm:px-8">
        <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.02em]">{t("status.title")}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">{t("status.lead")}</p>
        <div className="mt-9 min-h-60">
          {report && <Report report={report} />}
          {failed && <p className="rounded-xl border border-border p-5 text-[14px]">{t("status.error")}</p>}
        </div>
      </div>
    </Page>
  );
}
