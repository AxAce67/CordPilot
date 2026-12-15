import { type T } from "../../i18n";
import { ArrowRight, Check, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { Overview } from "../../api";
import { Rows, useLabels } from "./Operations";
import { sections, startSteps } from "./sections";

function Features({ features, base, t }: { features: Overview["features"]; base: string; t: T }) {
  const items = sections.filter(([key]) => key in features);
  const used = items.filter(([key]) => !!features[key]).length;
  return (
    <section className="mt-8">
      <div className="section-title">
        <h2>{t("Features")}</h2>
        <span className="text-[13px] text-muted">{t("{used} of {items} in use", { used, items: items.length })}</span>
      </div>
      <div className="features">
        {items.map(([key, name, Icon, about]) => {
          const value = features[key];
          const on = !!value;
          return (
            <Link key={key} to={base + "/" + key} data-on={on || undefined}>
              <span className="feature-icon">
                <Icon size={16} strokeWidth={1.75} />
              </span>
              <span className="min-w-0">
                <strong>{t(name)}</strong>
                <small>{t(about)}</small>
              </span>
              <span className="status" data-tone={on ? "ok" : undefined}>
                {typeof value === "number" && value ? value.toLocaleString(t.lang) : on ? t("On") : t("Not set up")}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function GettingStarted({ features, base, t, id }: { features: Overview["features"]; base: string; t: T; id: string }) {
  const key = "cordpilot:start-hidden:" + id;
  const [hidden, hide] = useState(() => localStorage.getItem(key) === "1");
  const done = startSteps.filter(([k]) => !!features[k]).length;
  if (hidden || done === startSteps.length) return null;
  const next = startSteps.find(([k]) => !features[k])![0];
  return (
    <section className="start mt-8">
      <div className="start-head">
        <div>
          <h2>{t("Getting started")}</h2>
          <p>{t("Recommended order. {done} of {startSteps} done.", { done, startSteps: startSteps.length })}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Hide")}
          onClick={() => {
            localStorage.setItem(key, "1");
            hide(true);
          }}
        >
          <X size={15} />
        </button>
      </div>
      <div className="start-progress" style={{ ["--done" as string]: done / startSteps.length }} />
      <ol>
        {startSteps.map(([k, name, about]) => {
          const on = !!features[k];
          return (
            <li key={k} data-done={on || undefined} data-next={k === next || undefined}>
              <span className="start-mark">{on && <Check size={13} strokeWidth={3} />}</span>
              <span className="min-w-0">
                <strong>{t(name)}</strong>
                <small>{t(about)}</small>
              </span>
              {!on && (
                <Link className={k === next ? "start-go" : "link"} to={base + "/" + k}>
                  {t("Set up")}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Summary({ data, base }: { data: Overview; base: string }) {
  const { t, label } = useLabels();
  const { server, pending } = data;
  const recent = data.history.filter((row) => !pending.some((item) => item.id === row.id)).slice(0, 5);
  const stats: [string, number, string?][] = [
    [t("Channels"), server.channels, base + "/server"],
    [t("Roles"), server.roles, base + "/server"],
    [t("Open tickets"), server.openTickets, base + "/tickets"],
    [label("awaiting_approval"), pending.length, base + "/approvals"],
  ];
  return (
    <>
      {pending.length > 0 && (
        <section className="callout warn mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>{t("Changes waiting for your approval: {pending}", { pending: pending.length })}</h2>
            <Link to={base + "/approvals"} className="inline-flex items-center gap-1.5 text-[13px] font-medium">
              {t("Go to approvals")}
              <ArrowRight size={14} />
            </Link>
          </div>
          <Rows rows={pending.slice(0, 3)} pending path={base + "/approvals"} />
        </section>
      )}
      <dl className="metrics">
        {stats.map(([name, value, to]) => (
          <Link key={name} to={to!}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </Link>
        ))}
      </dl>
      {data.features && <GettingStarted features={data.features} base={base} t={t} id={base.split("/")[2]!} />}
      {data.features && <Features features={data.features} base={base} t={t} />}
      {data.insights && <Trends stats={data.insights} base={base} t={t} />}
      <section className="mt-8">
        <div className="section-title">
          <h2>{t("Recent operations")}</h2>
          <Link to={base + "/history"}>
            {t("View all")}
            <ArrowRight size={14} />
          </Link>
        </div>
        <Rows rows={recent} path={base + "/history"} />
      </section>
    </>
  );
}

function Trends({ stats, base, t }: { stats: NonNullable<Overview["insights"]>; base: string; t: T }) {
  const { days, events, total, verified, issues, until } = stats;
  const sum = (key: "joins" | "leaves") => days.reduce((n, d) => n + d[key], 0);
  const max = Math.max(1, ...days.map((d) => d.size));
  const figures: [string, string | number][] = [
    [t("Joining"), days.length ? sum("joins") : "—"],
    [t("Leaves"), days.length ? sum("leaves") : "—"],
    [t("Verified"), total ? Math.round((verified * 100) / total) + "%" : "—"],
    [t("Security detections"), events],
  ];
  return (
    <section className="mt-8">
      <div className="section-title">
        <h2>{t("Last 7 days")}</h2>
        <Link to={base + "/stats"}>
          {t("Statistics")}
          <ArrowRight size={14} />
        </Link>
      </div>
      {until && (
        <p role="status" className="notice warn mb-4">
          {t("Extra verification is on until {time}", { time: new Date(until).toLocaleString(t.lang) })}
        </p>
      )}
      <div className="panel grid gap-8 p-6 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h3 className="text-[13px] text-muted">{t("Members")}</h3>
          {days.length ? (
            <div className="mt-4 grid h-32 grid-cols-7 items-end gap-2">
              {days.map((d) => (
                <div
                  className="flex h-full flex-col items-center justify-end gap-1.5 text-[11px] tabular-nums"
                  key={d.day}
                >
                  <span className="text-muted">{d.size}</span>
                  <div
                    className="w-full max-w-7 rounded-sm bg-brand"
                    style={{ height: Math.max(2, Math.round((d.size * 80) / max)) }}
                  />
                  <span className="text-muted">{d.day.slice(5).replace("-", "/")}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm leading-6 text-muted">
              {t("The bot records member counts once a day. The first one will appear here.")}
            </p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 text-sm md:border-l md:border-border md:pl-8">
          {figures.map(([key, value]) => (
            <div key={key}>
              <dt className="text-[13px] text-muted">{key}</dt>
              <dd className="mt-1 text-[22px] font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {issues.length > 0 && (
        <p className="notice warn mt-4">
          {issues.join(" / ")}{" "}
          <Link className="link" to={base + "/security"}>
            {t("Check settings")}
          </Link>
        </p>
      )}
    </section>
  );
}
