import { useState } from "react";
import type { ServerStats } from "../../api";
import { useI18n, weekdays, type T } from "../../i18n";
import { Pending } from "./Pending";
import { useGuildReads, useRead } from "./reads";

type Metric = "messages" | "voiceMinutes";
const PERIODS = [7, 30, 90] as const;

const hours = (minutes: number) => Math.round(minutes / 6) / 10;
const shown = (metric: Metric, value: number, t: T) =>
  metric === "messages"
    ? t("{n} messages", { n: value.toLocaleString(t.lang) })
    : t("{n} hours", { n: hours(value).toLocaleString(t.lang) });

function Change({ now, before, t }: { now: number; before?: number; t: T }) {
  if (!before) return null;
  const rate = Math.round(((now - before) / before) * 100);
  return (
    <small className="ml-2 text-[13px] font-normal text-muted">
      {rate > 0 ? "+" : ""}
      {rate}% {t("vs. previous")}
    </small>
  );
}

function allDays(stats: ServerStats) {
  const recorded = new Map(stats.daily.map((d) => [d.day, d]));
  const start = Date.parse(stats.from);
  return Array.from({ length: stats.days }, (_, i) => {
    const day = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    return recorded.get(day) ?? { day, messages: 0, voiceMinutes: 0 };
  });
}

function Daily({ stats, metric, t }: { stats: ServerStats; metric: Metric; t: T }) {
  const days = allDays(stats);
  const max = Math.max(1, ...days.map((d) => d[metric]));
  const label = (day: string) => day.slice(5).replace("-", "/");
  return (
    <div>
      <div className="stats-bars" role="img" aria-label={t("Per day")}>
        {days.map((d) => (
          <span key={d.day} data-tip={`${label(d.day)}  ${shown(metric, d[metric], t)}`}>
            <i style={{ height: `${(d[metric] / max) * 100}%` }} />
          </span>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted tabular-nums">
        <span>{label(days[0]!.day)}</span>
        <span>{label(days.at(-1)!.day)}</span>
      </div>
    </div>
  );
}

function Heatmap({ stats, metric, t }: { stats: ServerStats; metric: Metric; t: T }) {
  const cells = new Map(stats.hours.map((h) => [h.weekday * 24 + h.hour, h[metric]]));
  const max = Math.max(1, ...cells.values());
  return (
    <div className="overflow-x-auto">
      <div className="stats-heat">
        {weekdays(t.lang).map((name, weekday) => (
          <div key={name} className="contents">
            <b>{name}</b>
            {Array.from({ length: 24 }, (_, hour) => {
              const value = cells.get(weekday * 24 + hour) ?? 0;
              return (
                <i
                  key={hour}
                  title={`${name} ${hour}:00  ${shown(metric, value, t)}`}
                  style={value ? { opacity: 0.2 + (value / max) * 0.8 } : undefined}
                  data-on={value > 0 || undefined}
                />
              );
            })}
          </div>
        ))}
        <b />
        {Array.from({ length: 24 }, (_, hour) => (
          <small key={hour}>{hour % 6 === 0 ? hour : ""}</small>
        ))}
      </div>
    </div>
  );
}

function Channels({ stats, metric, t }: { stats: ServerStats; metric: Metric; t: T }) {
  const rows = stats.channels
    .filter((c) => c[metric])
    .sort((a, b) => b[metric] - a[metric])
    .slice(0, 10);
  if (!rows.length) return <p className="text-sm text-muted">{t("Nothing recorded yet.")}</p>;
  return (
    <ol className="stats-rank">
      {rows.map((c) => (
        <li key={c.id}>
          <span>{c.name ?? t("Deleted channel")}</span>
          <em>{shown(metric, c[metric], t)}</em>
          <i style={{ width: `${(c[metric] / rows[0]![metric]) * 100}%` }} />
        </li>
      ))}
    </ol>
  );
}

export function Stats({ version }: { version: number }) {
  const { t } = useI18n();

  const [days, period] = useState<number>(30);
  const [metric, show] = useState<Metric>("messages");
  const { data: stats, error } = useRead(useGuildReads().serverStats, days, version);
  if (error)
    return (
      <p role="alert">
        {error === 429
          ? t("Too many requests. Try again in a minute.")
          : t("Could not load this. Please try again later.")}
      </p>
    );
  const size = stats?.members.at(-1)?.size;
  const sum = (key: "joins" | "leaves") => stats?.members.reduce((n, d) => n + d[key], 0) ?? 0;
  return (
    <div className="sections">
      <div className="switcher">
        {PERIODS.map((d) => (
          <button key={d} aria-pressed={days === d} onClick={() => period(d)}>
            {t("{d} days", { d })}
          </button>
        ))}
      </div>
      {!stats ? (
        <Pending />
      ) : (
        <>
          <dl className="metrics">
            <div>
              <dt>{t("Members")}</dt>
              <dd>{size?.toLocaleString(t.lang) ?? "–"}</dd>
            </div>
            <div>
              <dt>{t("Joined / left")}</dt>
              <dd>
                {sum("joins")} / {sum("leaves")}
              </dd>
            </div>
            <div>
              <dt>{t("Messages")}</dt>
              <dd>
                {stats.totals.messages.toLocaleString(t.lang)}
                <Change now={stats.totals.messages} before={stats.previous?.messages} t={t} />
              </dd>
            </div>
            <div>
              <dt>{t("Voice (hours)")}</dt>
              <dd>
                {hours(stats.totals.voiceMinutes).toLocaleString(t.lang)}
                <Change now={stats.totals.voiceMinutes} before={stats.previous?.voiceMinutes} t={t} />
              </dd>
            </div>
          </dl>
          {!stats.since || stats.since > new Date(Date.now() - days * 86_400_000).toISOString() ? (
            <p className="notice">
              {stats.since
                ? t("Messages and voice have been counted since {date}. Earlier days show 0.", {
                    date: new Date(stats.since).toLocaleDateString(t.lang),
                  })
                : t("Counting has just started. Messages appear here within a few minutes.")}
            </p>
          ) : null}
          <div className="switcher">
            {(["messages", "voiceMinutes"] as const).map((m) => (
              <button key={m} aria-pressed={metric === m} onClick={() => show(m)}>
                {m === "messages" ? t("Messages") : t("Voice time")}
              </button>
            ))}
          </div>
          <section>
            <div className="section-title">
              <h2>{t("Per day")}</h2>
            </div>
            <div className="panel p-6">
              <Daily stats={stats} metric={metric} t={t} />
            </div>
          </section>
          <section>
            <div className="section-title">
              <h2>{t("Busy hours")}</h2>
              <span className="text-[13px] text-muted">{t("Japan time")}</span>
            </div>
            <div className="panel p-6">
              <Heatmap stats={stats} metric={metric} t={t} />
            </div>
          </section>
          <section>
            <div className="section-title">
              <h2>{t("Top channels")}</h2>
            </div>
            <div className="panel p-6">
              <Channels stats={stats} metric={metric} t={t} />
            </div>
          </section>
          {stats.quiet.length > 0 && metric === "messages" && (
            <section>
              <div className="section-title">
                <h2>{t("Channels without messages")}</h2>
              </div>
              <p className="text-sm leading-7 text-muted">{stats.quiet.map((c) => "#" + c.name).join("　")}</p>
            </section>
          )}
          <p className="text-[13px] leading-6 text-muted">
            {t(
              "Only the number of messages and the time in voice per channel are stored, never who wrote them or what they said. Bots are not counted.",
            )}
          </p>
        </>
      )}
    </div>
  );
}
