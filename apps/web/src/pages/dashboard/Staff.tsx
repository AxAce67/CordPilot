import { lookup, type Key } from "../../i18n";
import { useGuildReads } from "./reads";
import { Pending } from "./Pending";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { categories, type Category, type Settings, settings } from "../../../../../packages/core/src/staff/schema";
import { type Activity } from "../../api";
import { Button } from "../../components/ui";
import { Checklist, Group, SaveBar, type Props } from "./Fields";
import { MemberList } from "./MemberPicker";
import { channelGroups } from "./Channels";
import { Moderation } from "./Tools";
import { Members } from "./Members";

type Editor = Props & { v: Settings; patch: (delta: Partial<Settings>) => void };
const titles: Record<Category, Key> = {
  message: "Messages",
  member: "Members",
  voice: "Voice",
  role: "Roles",
  channel: "Channels",
  moderation: "Moderation",
  security: "Security",
  server: "Server",
};
const events: Record<string, Key> = {
  delete: "Deleted",
  create: "Newly created",
  edit: "Edited",
  join: "Joined",
  leave: "Left",
  nickname: "Nickname changed",
  timeout: "Timeout",
  remove_timeout: "Timeout removed",
  grant: "Given",
  revoke: "Revoked",
  move: "Moved",
  mute: "Muted",
  unmute: "Unmuted",
  permissions: "Permissions changed",
  update: "Settings changed",
  bot_add: "Bot added",
  webhook_create: "Webhook created",
  kick: "Kick",
  ban: "Ban",
  unban: "Unban",
  warn: "Warning",
};
function Timeline({
  t,
  rows,
  id,
  category,
  filter,
}: Props & { rows: Activity["rows"]; category: string; filter: (c: string) => void }) {
  return (
    <div className="stack">
      <div className="flex gap-4 items-center">
        <select aria-label={t("Type")} className="!w-auto" value={category} onChange={(e) => filter(e.target.value)}>
          <option value="">{t("All events")}</option>
          {categories.map((k) => (
            <option value={k} key={k}>
              {t(titles[k])}
            </option>
          ))}
        </select>
        <small className="text-muted">{t("Latest 100")}</small>
      </div>
      {!rows.length && <p className="empty panel">{t("No events yet. Choose what to record in Settings.")}</p>}
      <div>
        {rows.map((r) => (
          <div className="border-b border-border py-4 space-y-1" key={r.id}>
            <div className="flex justify-between flex-wrap gap-2">
              <strong>
                {lookup(t, titles, r.category)} · {lookup(t, events, r.event)}
              </strong>
              <time className="text-muted text-xs">{new Date(r.createdAt).toLocaleString(t.lang)}</time>
            </div>
            <div className="text-muted">
              {r.userId && (
                <Link className="link" to={"/dashboard/" + id + "/members?user=" + r.userId}>
                  {r.userId}
                </Link>
              )}{" "}
              {r.channelId && "#" + r.channelId} {r.actorId && " · " + r.actorId}
            </div>
            <p className="whitespace-pre-wrap">{r.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function LogSettings({ t, data, v, patch, id }: Editor) {
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])].filter(
    (c) => c.id && c.type === "text",
  );
  return (
    <>
      <Group
        title={t("Events to record")}
        description={t(
          "Destinations must deny View Channel to @everyone. Retention applies to new entries. Forwarded Discord messages are kept separately.",
        )}
      >
        <div className="log-events">
          {categories.map((category) => {
            const title = t(titles[category]);
            const row = v.logs.find((x) => x.category === category);
            const other = v.logs.filter((x) => x.category !== category);
            const update = (delta: Partial<Settings["logs"][number]>) =>
              patch({ logs: v.logs.map((r) => (r.category === category ? { ...r, ...delta } : r)) });
            return (
              <div key={category} className="log-event" data-on={!!row || undefined}>
                <label className="check font-medium">
                  <input
                    type="checkbox"
                    checked={!!row}
                    onChange={(e) =>
                      patch({
                        logs: e.target.checked ? [...other, { category, title, days: 30, color: "#666666" }] : other,
                      })
                    }
                  />
                  {title}
                </label>
                {row && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label>
                      {t("Private destination")}
                      <select
                        value={row.channel ?? ""}
                        onChange={(e) => update({ channel: e.target.value || undefined })}
                      >
                        <option value="">{t("Dashboard only")}</option>
                        {channels.map((c) => (
                          <option key={c.id} value={c.id}>
                            # {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t("Retention in days")}
                      <input
                        type="number"
                        min={1}
                        max={365}
                        required
                        value={row.days || ""}
                        onChange={(e) => update({ days: Number(e.target.value) })}
                      />
                    </label>
                    {row.channel && (
                      <>
                        <label>
                          {t("Embed title")}
                          <input
                            required
                            maxLength={100}
                            value={row.title}
                            onChange={(e) => update({ title: e.target.value })}
                          />
                        </label>
                        <label>
                          {t("Embed color")}{" "}
                          <input type="color" value={row.color} onChange={(e) => update({ color: e.target.value })} />
                        </label>
                      </>
                    )}
                    {category === "message" && (
                      <label className="check sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={v.content}
                          onChange={(e) => patch({ content: e.target.checked })}
                        />
                        {t("Store and forward available text for edits and deletions")}
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Group>
      <Group
        title={t("Not recorded")}
        description={t("Events from these members, roles and channels are not recorded.")}
      >
        <div className="grid w-full gap-2">
          <h3 className="font-medium">{t("Members")}</h3>
          <MemberList
            id={id}
            t={t}
            value={v.excludeUsers}
            label={t("Members not recorded")}
            change={(excludeUsers) => patch({ excludeUsers })}
          />
        </div>
        <div className="grid w-full gap-2">
          <h3 className="font-medium">{t("Roles")}</h3>
          <Checklist
            items={data.roles.flatMap((r) => (r.id && r.id !== id ? [{ id: r.id, name: r.name }] : []))}
            selected={v.excludeRoles}
            change={(excludeRoles) => patch({ excludeRoles })}
          />
        </div>
        <div className="grid w-full gap-2">
          <h3 className="font-medium">{t("Channels")}</h3>
          <Checklist
            items={channelGroups(data).flatMap((g) =>
              g.channels.map((c) => ({ id: c.id!, name: (g.name ? g.name + " / " : "") + "#" + c.name })),
            )}
            selected={v.excludeChannels}
            change={(excludeChannels) => patch({ excludeChannels })}
          />
        </div>
      </Group>
    </>
  );
}
function Points({ t, v, patch }: Editor) {
  return (
    <Group
      title={t("Warnings & points")}
      description={t("New warnings under Members trigger crossed thresholds. Bans require staff review.")}
    >
      <label>
        {t("Default validity in days (0 for no expiry)")}
        <input
          type="number"
          min={0}
          max={3650}
          required
          value={v.expiry}
          onChange={(e) => patch({ expiry: Number(e.target.value) })}
        />
      </label>
      <label className="check">
        <input type="checkbox" checked={v.automatic} onChange={(e) => patch({ automatic: e.target.checked })} />
        {t("Enable point thresholds")}
      </label>
      {v.thresholds.map((rule, i) => {
        const update = (delta: Partial<typeof rule>) =>
          patch({ thresholds: v.thresholds.map((x, j) => (i === j ? { ...x, ...delta } : x)) });
        return (
          <div key={i} className="threshold grid gap-3 items-end grid-cols-2 sm:grid-cols-[1fr_2fr_1fr_auto]">
            <label>
              {t("Points")}
              <input
                required
                type="number"
                min={1}
                max={10000}
                value={rule.points || ""}
                onChange={(e) => update({ points: Number(e.target.value) })}
              />
            </label>
            <label>
              {t("Response")}
              <select value={rule.action} onChange={(e) => update({ action: e.target.value as typeof rule.action })}>
                <option value="dm">{t("Warn via DM")}</option>
                <option value="timeout">{t("Timeout")}</option>
                <option value="review">{t("Ban review")}</option>
              </select>
            </label>
            {rule.action === "timeout" ? (
              <label>
                {t("Minutes")}
                <input
                  required
                  type="number"
                  min={1}
                  max={40320}
                  value={rule.minutes || ""}
                  onChange={(e) => update({ minutes: Number(e.target.value) })}
                />
              </label>
            ) : (
              <span />
            )}
            <Button
              variant="ghost"
              type="button"
              onClick={() => patch({ thresholds: v.thresholds.filter((_, j) => i !== j) })}
            >
              {t("Remove")}
            </Button>
          </div>
        );
      })}
      <Button
        type="button"
        variant="secondary"
        disabled={v.thresholds.length >= 12}
        onClick={() =>
          patch({
            thresholds: [
              ...v.thresholds,
              { points: Math.max(0, ...v.thresholds.map((rule) => rule.points)) + 1, action: "dm", minutes: 10 },
            ],
          })
        }
      >
        {t("Add threshold")}
      </Button>
    </Group>
  );
}
export default function Staff(props: Props & { section: string }) {
  const { section, t, id, plan } = props;
  const [tab, select] = useState(0);
  const [category, filter] = useState("");

  const [error, fail] = useState(false);
  const logs = section === "logs";
  const enabled = logs || (section === "moderation" && tab === 1);
  const source = useGuildReads().activity;
  const [info, set] = useState(() => (enabled ? source.peek(category) : undefined));
  const [v, edit] = useState(() => info?.config);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    fail(false);
    source.get(category).then(
      (r) => {
        if (live) {
          set((old) => (old ? { ...r, config: old.config } : r));
          edit((old) => old ?? r.config);
        }
      },
      () => {
        if (live) fail(true);
      },
    );
    return () => {
      live = false;
    };
  }, [source, category, enabled]);
  if (section === "members") return <Members {...props} />;
  const tabs = logs ? (["Recorded events", "Log settings"] as const) : (["Actions and AutoMod", "Points"] as const);
  const editor = { ...props, v: v!, patch: (delta: Partial<Settings>) => edit((old) => ({ ...old!, ...delta })) };
  const result = settings.safeParse(v);
  return (
    <div className="tabbed">
      <div className="switcher">
        {tabs.map((name, i) => (
          <button key={i} aria-pressed={i === tab} onClick={() => select(i)}>
            {name}
          </button>
        ))}
      </div>
      {!enabled ? (
        <Moderation {...props} />
      ) : error ? (
        <p role="alert">{t("Unable to load. Check administrator access.")}</p>
      ) : !info || !v ? (
        <Pending />
      ) : tab === 0 ? (
        <Timeline {...props} rows={info.rows} category={category} filter={filter} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (result.success) plan({ action: "settings", config: result.data, previous: info.config }, "staff");
          }}
        >
          {!logs && !!info.reviews.length && (
            <div>
              <h2>{t("Ban review")}</h2>
              {info.reviews.map((r) => (
                <Link
                  className="line justify-between flex-wrap"
                  key={r.id}
                  to={"/dashboard/" + id + "/members?user=" + r.user}
                >
                  <span>{r.user}</span>
                  <small>{new Date(r.at).toLocaleString(t.lang)}</small>
                </Link>
              ))}
            </div>
          )}
          {logs ? <LogSettings {...editor} /> : <Points {...editor} />}
          <SaveBar
            t={t}
            dirty={JSON.stringify(v) !== JSON.stringify(info.config)}
            error={result.success ? undefined : t("Check IDs, values and duplicate thresholds")}
            discard={() => edit(info.config)}
          />
        </form>
      )}
    </div>
  );
}
