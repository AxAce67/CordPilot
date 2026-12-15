import { type Key, type T } from "../../i18n";
import { useState, type FormEvent } from "react";
import type { Automation } from "../../../../../packages/core/src/automation/schema";
import { stableStringify } from "../../../../../packages/core/src/util";
import { guildApi, type EventList } from "../../api";
import { Button } from "../../components/ui";
import { Channel, Group, Review, SaveBar, Toggle, type Props } from "./Fields";
import { Pending } from "./Pending";
import { useGuildReads, useRead } from "./reads";

type Event = EventList[number];
const REMINDERS: [number, Key][] = [
  [1440, "1 day before"],
  [60, "1 hour before"],
  [10, "10 minutes before"],
];

function Interested({ id, event, t }: { id: string; event: Event; t: T }) {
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
      <summary className="cursor-pointer">{t("{interested} interested", { interested: event.interested })}</summary>
      <p className="mt-2 leading-6">{failed ? t("Could not load.") : (names?.join(", ") ?? t("Loading…"))}</p>
    </details>
  );
}

function Upcoming({ id, data, t, plan }: Props) {
  const { data: events, error } = useRead(useGuildReads().events, undefined);
  if (error) return <p role="alert">{t("Could not load events.")}</p>;
  if (!events) return <Pending />;
  if (!events.length) return <p className="text-sm text-muted">{t("No scheduled events.")}</p>;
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
                  {new Date(e.start).toLocaleString(t.lang, { dateStyle: "medium", timeStyle: "short" })}
                  {" · "}
                  {e.location ?? channels.find((c) => c.id === e.channelId)?.name ?? "—"}
                  {e.repeats && " · " + t("Repeats")}
                  {active && " · " + t("Live")}
                </p>
                <div className="mt-2">
                  <Interested id={id} event={e} t={t} />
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
                  {active ? t("End") : t("Start")}
                </Button>
                {!active && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => plan({ action: "delete_event", id: e.id }, "event")}
                  >
                    {t("Delete")}
                  </Button>
                )}
              </div>
            </article>
          );
        })}
    </div>
  );
}

function Create({ data, t, plan }: Props) {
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
      <Group title={t("Create an event")}>
        <div className="grid w-full gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            {t("Name")}
            <input name="name" required maxLength={100} />
          </label>
          <label>
            {t("Starts")}
            <input name="start" type="datetime-local" required />
          </label>
          <label>
            {external ? t("Ends") : t("Ends (optional)")}
            <input name="end" type="datetime-local" required={external} />
          </label>
          <label>
            {t("Where")}
            <select
              value={external ? "external" : "voice"}
              onChange={(e) => setExternal(e.target.value === "external")}
            >
              <option value="voice">{t("Voice channel")}</option>
              <option value="external">{t("Somewhere else")}</option>
            </select>
          </label>
          {external ? (
            <label>
              {t("Place or URL")}
              <input name="location" required maxLength={100} />
            </label>
          ) : (
            <label>
              {t("Channel")}
              <select name="channel" required defaultValue="">
                <option value="" disabled>
                  {t("Choose a channel")}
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
            {t("Repeats")}
            <select name="repeat" defaultValue="">
              <option value="">{t("Never")}</option>
              <option value="daily">{t("Daily")}</option>
              <option value="weekly">{t("Weekly")}</option>
              <option value="biweekly">{t("Every two weeks")}</option>
              <option value="monthly">{t("Monthly (same week and weekday)")}</option>
            </select>
          </label>
          <label className="sm:col-span-2">
            {t("Description (optional)")}
            <textarea name="description" maxLength={1000} rows={3} />
          </label>
        </div>
        <Review t={t} />
      </Group>
    </form>
  );
}

function Notices({ data, t, plan, config }: Props & { config: Automation }) {
  const [draft, set] = useState(config.events);
  const edit = (value: Partial<NonNullable<typeof draft>>) => draft && set({ ...draft, ...value });
  // An AI client can set any number of minutes.
  const custom = (config.events?.reminders ?? []).filter((m) => !REMINDERS.some(([known]) => known === m));
  const reminders: [number, string][] = [
    ...REMINDERS.map(([m, label]): [number, string] => [m, t(label)]),
    ...custom.map((m): [number, string] => [m, t("{minutes} minutes before", { minutes: m })]),
  ];
  const dirty = stableStringify(draft ?? null) !== stableStringify(config.events ?? null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        plan({ config: { ...config, events: draft }, previous: config }, "automation");
      }}
    >
      <Group title={t("Announcements and reminders")}>
        <Toggle
          title={t("Let the bot post about events")}
          description={t("Events in channels that @everyone cannot see are skipped.")}
          checked={!!draft}
          change={(on) => set(on ? { channel: "", announce: true, reminders: [60] } : undefined)}
        />
        {draft && (
          <>
            <div className="grid w-full gap-4 sm:grid-cols-2">
              <label>
                {t("Channel")}
                <Channel data={data} t={t} value={draft.channel} change={(channel) => edit({ channel })} />
              </label>
              <label>
                {t("Role to mention")}
                <select value={draft.role ?? ""} onChange={(e) => edit({ role: e.target.value || undefined })}>
                  <option value="">{t("None")}</option>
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
                {t("When created")}
              </label>
              {reminders.map(([minutes, label]) => (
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
                  {label}
                </label>
              ))}
            </div>
          </>
        )}
      </Group>
      <SaveBar t={t} dirty={dirty} discard={() => set(config.events)} />
    </form>
  );
}

export function Events(props: Props) {
  const { t } = props;
  const { data: automation, error } = useRead(useGuildReads().automation, undefined);
  return (
    <div className="sections">
      <section>
        <div className="section-title">
          <h2>{t("Upcoming")}</h2>
        </div>
        <Upcoming {...props} />
      </section>
      <Create {...props} />
      {automation ? (
        <Notices {...props} config={automation.config} />
      ) : (
        error && <p className="notice">{t("Announcements need administrator permissions.")}</p>
      )}
    </div>
  );
}
