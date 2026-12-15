import { useState, type FormEvent } from "react";
import type { Automation } from "../../../../../packages/core/src/automation/schema";
import { stableStringify } from "../../../../../packages/core/src/util";
import { guildApi, type EventList } from "../../api";
import { Button } from "../../components/ui";
import { Channel, Group, Review, SaveBar, Toggle, type Props } from "./Fields";
import { Pending } from "./Pending";
import { useGuildReads, useRead } from "./reads";

type Event = EventList[number];
const REMINDERS = [
  [1440, "1日前", "1 day before"],
  [60, "1時間前", "1 hour before"],
  [10, "10分前", "10 minutes before"],
] as const;

function Interested({ id, event, ja }: { id: string; event: Event; ja: boolean }) {
  const [names, set] = useState<string[]>();
  const [failed, fail] = useState(false);
  const load = async () => {
    if (names) return;
    fail(false);
    try {
      const { users, more } = await guildApi(id).eventUsers(event.id);
      set([...users.map((u) => u.name), ...(more ? ["…"] : [])]);
    } catch {
      fail(true);
    }
  };
  return (
    <details className="text-[13px] text-muted" onToggle={(e) => e.currentTarget.open && void load()}>
      <summary className="cursor-pointer">
        {ja ? `興味あり ${event.interested}人` : `${event.interested} interested`}
      </summary>
      <p className="mt-2 leading-6">
        {failed
          ? ja
            ? "読み込めませんでした。"
            : "Could not load."
          : (names?.join(ja ? "、" : ", ") ?? (ja ? "読み込み中…" : "Loading…"))}
      </p>
    </details>
  );
}

function Upcoming({ id, data, ja, plan }: Props) {
  const { data: events, error } = useRead(useGuildReads().events, undefined);
  if (error) return <p role="alert">{ja ? "イベントを読み込めませんでした。" : "Could not load events."}</p>;
  if (!events) return <Pending />;
  if (!events.length)
    return <p className="text-sm text-muted">{ja ? "予定されているイベントはありません。" : "No scheduled events."}</p>;
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])];
  return (
    <div className="stack">
      {[...events]
        .sort((a, b) => a.start.localeCompare(b.start))
        .map((e) => {
          const active = e.status === "active";
          return (
            <article key={e.id} className="panel flex flex-wrap items-start justify-between gap-4 p-5">
              <div className="min-w-0">
                <h3 className="font-semibold">{e.name}</h3>
                <p className="mt-1 text-[13px] text-muted">
                  {new Date(e.start).toLocaleString(ja ? "ja" : "en", { dateStyle: "medium", timeStyle: "short" })}
                  {" · "}
                  {e.location ?? channels.find((c) => c.id === e.channelId)?.name ?? "—"}
                  {e.repeats && (ja ? " · 繰り返し" : " · Repeats")}
                  {active && (ja ? " · 開催中" : " · Live")}
                </p>
                <div className="mt-2">
                  <Interested id={id} event={e} ja={ja} />
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    plan({ action: "update_event", id: e.id, status: active ? "completed" : "active" }, "event")
                  }
                >
                  {active ? (ja ? "終了する" : "End") : ja ? "開始する" : "Start"}
                </Button>
                {!active && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => plan({ action: "delete_event", id: e.id }, "event")}
                  >
                    {ja ? "削除" : "Delete"}
                  </Button>
                )}
              </div>
            </article>
          );
        })}
    </div>
  );
}

function Create({ data, ja, plan }: Props) {
  const [external, setExternal] = useState(false);
  const voice = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])].filter(
    (c) => c.type === "voice" || c.type === "stage",
  );
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim() || undefined;
    const time = (key: string) => {
      const value = text(key);
      return value && new Date(value).toISOString();
    };
    plan(
      {
        action: "create_event",
        name: text("name"),
        description: text("description"),
        start: time("start"),
        end: time("end"),
        channel: external ? undefined : text("channel"),
        location: external ? text("location") : undefined,
        repeat: text("repeat"),
      },
      "event",
    );
  };
  return (
    <form onSubmit={submit}>
      <Group title={ja ? "イベントを作る" : "Create an event"}>
        <div className="grid w-full gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            {ja ? "イベント名" : "Name"}
            <input name="name" required maxLength={100} />
          </label>
          <label>
            {ja ? "開始" : "Starts"}
            <input name="start" type="datetime-local" required />
          </label>
          <label>
            {external ? (ja ? "終了" : "Ends") : ja ? "終了（任意）" : "Ends (optional)"}
            <input name="end" type="datetime-local" required={external} />
          </label>
          <label>
            {ja ? "場所" : "Where"}
            <select
              value={external ? "external" : "voice"}
              onChange={(e) => setExternal(e.target.value === "external")}
            >
              <option value="voice">{ja ? "ボイスチャンネル" : "Voice channel"}</option>
              <option value="external">{ja ? "Discordの外" : "Somewhere else"}</option>
            </select>
          </label>
          {external ? (
            <label>
              {ja ? "場所の名前・URL" : "Place or URL"}
              <input name="location" required maxLength={100} />
            </label>
          ) : (
            <label>
              {ja ? "チャンネル" : "Channel"}
              <select name="channel" required defaultValue="">
                <option value="" disabled>
                  {ja ? "選択してください" : "Choose a channel"}
                </option>
                {voice.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {ja ? "繰り返し" : "Repeats"}
            <select name="repeat" defaultValue="">
              <option value="">{ja ? "なし" : "Never"}</option>
              <option value="daily">{ja ? "毎日" : "Daily"}</option>
              <option value="weekly">{ja ? "毎週" : "Weekly"}</option>
              <option value="biweekly">{ja ? "隔週" : "Every two weeks"}</option>
              <option value="monthly">{ja ? "毎月（同じ週の同じ曜日）" : "Monthly (same week and weekday)"}</option>
            </select>
          </label>
          <label className="sm:col-span-2">
            {ja ? "説明（任意）" : "Description (optional)"}
            <textarea name="description" maxLength={1000} rows={3} />
          </label>
        </div>
        <Review ja={ja} />
      </Group>
    </form>
  );
}

function Notices({ data, ja, plan, config }: Props & { config: Automation }) {
  const [draft, set] = useState(config.events);
  const edit = (value: Partial<NonNullable<typeof draft>>) => draft && set({ ...draft, ...value });
  // An AI client can set any number of minutes.
  const custom = (config.events?.reminders ?? []).filter((m) => !REMINDERS.some(([known]) => known === m));
  const reminders = [...REMINDERS, ...custom.map((m) => [m, `${m}分前`, `${m} minutes before`] as const)];
  const dirty = stableStringify(draft ?? null) !== stableStringify(config.events ?? null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        plan({ config: { ...config, events: draft }, previous: config }, "automation");
      }}
    >
      <Group title={ja ? "告知とリマインド" : "Announcements and reminders"}>
        <Toggle
          title={ja ? "Botがイベントを知らせる" : "Let the bot post about events"}
          description={
            ja
              ? "@everyoneが見られないチャンネルのイベントは知らせません。"
              : "Events in channels that @everyone cannot see are skipped."
          }
          checked={!!draft}
          change={(on) => set(on ? { channel: "", announce: true, reminders: [60] } : undefined)}
        />
        {draft && (
          <>
            <div className="grid w-full gap-4 sm:grid-cols-2">
              <label>
                {ja ? "投稿先" : "Channel"}
                <Channel data={data} ja={ja} value={draft.channel} change={(channel) => edit({ channel })} />
              </label>
              <label>
                {ja ? "メンションするロール" : "Role to mention"}
                <select value={draft.role ?? ""} onChange={(e) => edit({ role: e.target.value || undefined })}>
                  <option value="">{ja ? "なし" : "None"}</option>
                  {data.roles
                    .filter((r) => r.name !== "@everyone")
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className="checklist">
              <label className="check">
                <input
                  type="checkbox"
                  checked={draft.announce}
                  onChange={(e) => edit({ announce: e.target.checked })}
                />
                {ja ? "作成したとき" : "When created"}
              </label>
              {reminders.map(([minutes, label, en]) => (
                <label key={minutes} className="check">
                  <input
                    type="checkbox"
                    checked={draft.reminders.includes(minutes)}
                    disabled={draft.reminders.length >= 3 && !draft.reminders.includes(minutes)}
                    onChange={(e) =>
                      edit({
                        reminders: e.target.checked
                          ? [...draft.reminders, minutes].sort((a, b) => b - a)
                          : draft.reminders.filter((m) => m !== minutes),
                      })
                    }
                  />
                  {ja ? label : en}
                </label>
              ))}
            </div>
          </>
        )}
      </Group>
      <SaveBar ja={ja} dirty={dirty} discard={() => set(config.events)} />
    </form>
  );
}

export function Events(props: Props) {
  const { ja } = props;
  const { data: automation, error } = useRead(useGuildReads().automation, undefined);
  return (
    <div className="sections">
      <section>
        <div className="section-title">
          <h2>{ja ? "予定" : "Upcoming"}</h2>
        </div>
        <Upcoming {...props} />
      </section>
      <Create {...props} />
      {automation ? (
        <Notices {...props} config={automation.config} />
      ) : (
        error && (
          <p className="notice">
            {ja
              ? "告知とリマインドの設定には、管理者権限が必要です。"
              : "Announcements need administrator permissions."}
          </p>
        )
      )}
    </div>
  );
}
