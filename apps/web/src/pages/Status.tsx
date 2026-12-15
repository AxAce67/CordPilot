import { CircleAlert, CircleCheck, CircleHelp, CircleX, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import type { StatusDay, StatusReport, StatusState } from "../../../api/src/status";
import { api } from "../api";
import { Page } from "../components/layout";
import { useI18n } from "../i18n";

const REFRESH_MS = 60_000;
const ICONS = { up: CircleCheck, degraded: CircleAlert, down: CircleX, maintenance: Wrench, unknown: CircleHelp };

function dayState(d: StatusDay): StatusState {
  if (d.down >= 5) return "down";
  if (d.down || d.degraded) return "degraded";
  if (d.maintenance) return "maintenance";
  return d.up ? "up" : "unknown";
}

function Bars({ days }: { days: StatusDay[] }) {
  const { t, lang } = useI18n();
  const describe = (d: StatusDay) => {
    const state = dayState(d);
    const date = new Date(d.ts * 1000).toLocaleDateString(lang, { month: "short", day: "numeric", timeZone: "UTC" });
    const text =
      state === "unknown"
        ? t("status.noData")
        : state === "maintenance"
          ? t("status.state.maintenance")
          : state === "up"
            ? t("status.dayOk")
            : t("status.dayTrouble", { down: String(d.down), degraded: String(d.degraded) });
    return `${date}: ${text}`;
  };
  return (
    <div className="mt-4">
      <div className="status-bars" role="img" aria-label={t("status.bars")}>
        {days.map((d) => (
          <span key={d.ts} data-state={dayState(d)} title={describe(d)} />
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
        {(["up", "degraded", "down", "maintenance", "unknown"] as const).map((state) => (
          <li key={state} data-state={state}>
            {t(`status.legend.${state}`)}
          </li>
        ))}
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
