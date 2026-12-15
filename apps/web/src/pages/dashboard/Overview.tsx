import { ask } from "../../components/confirm";
import { ArrowRight, Check, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { Mode, Overview } from "../../api";
import { Rows, useLabels } from "./Operations";
import { sections } from "./sections";

function Features({ features, base, ja }: { features: Overview["features"]; base: string; ja: boolean }) {
  const items = sections.filter(([key]) => key in features);
  const used = items.filter(([key]) => !!features[key]).length;
  return (
    <section className="mt-8">
      <div className="section-title">
        <h2>{ja ? "機能" : "Features"}</h2>
        <span className="text-[13px] text-muted">{ja ? `${items.length}個中${used}個を使用中` : `${used} of ${items.length} in use`}</span>
      </div>
      <div className="features">
        {items.map(([key, name, en, Icon, about, aboutEn]) => {
          const value = features[key];
          const on = !!value;
          return (
            <Link key={key} to={base + "/" + key} data-on={on || undefined}>
              <span className="feature-icon">
                <Icon size={16} strokeWidth={1.75} />
              </span>
              <span className="min-w-0">
                <strong>{ja ? name : en}</strong>
                <small>{ja ? about : aboutEn}</small>
              </span>
              <span className="status" data-tone={on ? "ok" : undefined}>
                {typeof value === "number" && value ? (ja ? value + "件" : value) : on ? (ja ? "オン" : "On") : ja ? "未設定" : "Off"}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

const steps = [
  ["security", "スパム・荒らし対策をオンにする", "Turn on spam protection", "連投や危険なリンクを自動で検知します。", "Detect floods and dangerous links automatically."],
  ["logs", "ログの送信先を決める", "Choose where logs go", "削除されたメッセージや入退室を後から確認できます。", "Review deleted messages and joins later."],
  ["backups", "定期バックアップを有効にする", "Enable scheduled backups", "壊れたときに、チャンネルやロールの構成を戻せます。", "Restore channels and roles if something breaks."],
  ["welcome", "参加したメンバーを歓迎する", "Welcome new members", "参加時にチャンネルやDMで案内を送ります。", "Greet members in a channel or by DM."],
  ["roles", "自動ロールを設定する", "Set up auto roles", "参加時のロール付与や、自分で選べるロールを用意します。", "Give roles on join or let members pick their own."],
] as const;

function GettingStarted({ features, base, ja, id }: { features: Overview["features"]; base: string; ja: boolean; id: string }) {
  const key = "cordpilot:start-hidden:" + id;
  const [hidden, hide] = useState(() => localStorage.getItem(key) === "1");
  const done = steps.filter(([k]) => !!features[k]).length;
  if (hidden || done === steps.length) return null;
  const next = steps.find(([k]) => !features[k])![0];
  return (
    <section className="start mt-8">
      <div className="start-head">
        <div>
          <h2>{ja ? "はじめの設定" : "Getting started"}</h2>
          <p>{ja ? `おすすめの順番です。${steps.length}個中${done}個が完了しています。` : `Recommended order. ${done} of ${steps.length} done.`}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={ja ? "非表示にする" : "Hide"}
          onClick={() => {
            localStorage.setItem(key, "1");
            hide(true);
          }}
        >
          <X size={15} />
        </button>
      </div>
      <div className="start-progress" style={{ ["--done" as string]: done / steps.length }} />
      <ol>
        {steps.map(([k, name, en, about, aboutEn]) => {
          const on = !!features[k];
          return (
            <li key={k} data-done={on || undefined} data-next={k === next || undefined}>
              <span className="start-mark">{on && <Check size={13} strokeWidth={3} />}</span>
              <span className="min-w-0">
                <strong>{ja ? name : en}</strong>
                <small>{ja ? about : aboutEn}</small>
              </span>
              {!on && (
                <Link className={k === next ? "start-go" : "link"} to={base + "/" + k}>
                  {ja ? "設定する" : "Set up"}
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
  const { ja, label } = useLabels();
  const { server, pending } = data;
  const recent = data.history.filter((row) => !pending.some((item) => item.id === row.id)).slice(0, 5);
  const stats: [string, number, string?][] = [
    [ja ? "チャンネル" : "Channels", server.channels, base + "/server"],
    [ja ? "ロール" : "Roles", server.roles, base + "/server"],
    [ja ? "対応中のチケット" : "Open tickets", server.openTickets, base + "/tickets"],
    [label("awaiting_approval"), pending.length, base + "/approvals"],
  ];
  return (
    <>
      {pending.length > 0 && (
        <section className="callout warn mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>{ja ? `${pending.length}件の変更があなたの承認を待っています` : `${pending.length} change${pending.length > 1 ? "s" : ""} waiting for your approval`}</h2>
            <Link to={base + "/approvals"} className="inline-flex items-center gap-1.5 text-[13px] font-medium">
              {ja ? "承認画面へ" : "Review"}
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
      {data.features && <GettingStarted features={data.features} base={base} ja={ja} id={base.split("/")[2]!} />}
      {data.features && <Features features={data.features} base={base} ja={ja} />}
      {data.insights && <Trends stats={data.insights} base={base} ja={ja} />}
      <section className="mt-8">
        <div className="section-title">
          <h2>{ja ? "最近の操作" : "Recent operations"}</h2>
          <Link to={base + "/history"}>
            {ja ? "すべて見る" : "View all"}
            <ArrowRight size={14} />
          </Link>
        </div>
        <Rows rows={recent} path={base + "/history"} />
      </section>
    </>
  );
}

export function Settings({ mode, busy, save }: { mode: Mode; busy: boolean; save: (mode: Mode) => void }) {
  const { ja, label } = useLabels();
  const descriptions = {
    always: ja ? "すべての変更を適用前に確認します。" : "Review every change before it runs.",
    auto: ja ? "権限の変更や削除など、影響の大きい操作を確認します。" : "Review high-impact changes such as deletions and permission updates.",
    off: ja ? "通常の操作は追加の承認なしで適用されます。" : "Apply ordinary operations without a separate confirmation.",
  };
  return (
    <fieldset disabled={busy} className="max-w-2xl">
      <legend className="text-lg font-semibold">{label("approval_mode")}</legend>
      <p className="mt-2 mb-6 text-sm leading-6 text-muted">
        {ja
          ? "このサーバーであなたが依頼する操作に適用されます。承認条件を緩める場合はDiscordのDMで確認してください。"
          : "Applies to your operations on this server. Relaxing these settings requires confirmation by Discord DM."}
      </p>
      {(["always", "auto", "off"] as const).map((key) => (
        <label key={key} className="mode-option">
          <input
            type="radio"
            name="mode"
            className="mt-1 size-4 shrink-0 accent-text"
            checked={mode === key}
            onChange={async () => {
              if (await ask({ title: ja ? `承認モードを「${label(key)}」に変更しますか？` : `Change approval mode to “${label(key)}”?`, action: ja ? "変更する" : "Change" })) save(key);
            }}
          />
          <span className="font-medium">
            {label(key)}
            <small className="mt-1 block text-sm font-normal leading-6 text-muted">{descriptions[key]}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function Trends({ stats, base, ja }: { stats: NonNullable<Overview["insights"]>; base: string; ja: boolean }) {
  const { days, events, total, verified, issues, until } = stats;
  const sum = (key: "joins" | "leaves") => days.reduce((n, d) => n + d[key], 0);
  const max = Math.max(1, ...days.map((d) => d.size));
  const figures: [string, string | number][] = [
    [ja ? "参加" : "Joins", days.length ? sum("joins") : "—"],
    [ja ? "退出" : "Leaves", days.length ? sum("leaves") : "—"],
    [ja ? "認証率" : "Verified", total ? Math.round((verified * 100) / total) + "%" : "—"],
    [ja ? "セキュリティ検知" : "Detections", events],
  ];
  return (
    <section className="mt-8">
      <div className="section-title">
        <h2>{ja ? "直近7日間" : "Last 7 days"}</h2>
        <Link to={base + "/verification"}>
          {ja ? "参加認証" : "Verification"}
          <ArrowRight size={14} />
        </Link>
      </div>
      {until && (
        <p role="status" className="notice warn mb-4">
          {ja ? "認証を強化しています。終了予定: " : "Extra verification is on until "}
          {new Date(until).toLocaleString()}
        </p>
      )}
      <div className="panel grid gap-8 p-6 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h3 className="text-[13px] text-muted">{ja ? "メンバー数（UTC）" : "Members (UTC)"}</h3>
          {days.length ? (
            <div className="mt-4 grid h-32 grid-cols-7 items-end gap-2">
              {days.map((d) => (
                <div className="flex h-full flex-col items-center justify-end gap-1.5 text-[11px] tabular-nums" key={d.day}>
                  <span className="text-muted">{d.size}</span>
                  <div className="w-full max-w-7 rounded-sm bg-brand" style={{ height: Math.max(2, Math.round((d.size * 80) / max)) }} />
                  <span className="text-muted">{d.day.slice(5).replace("-", "/")}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm leading-6 text-muted">
              {ja ? "Botが1日1回メンバー数を記録します。最初の記録までお待ちください。" : "The bot records member counts once a day. The first one will appear here."}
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
            {ja ? "設定を確認" : "Check settings"}
          </Link>
        </p>
      )}
    </section>
  );
}
