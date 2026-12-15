import { lookup, type Key, type T } from "../../i18n";
import { ask } from "../../components/confirm";
import { useGuildReads } from "./reads";
import { Pending } from "./Pending";
import { ChannelPicker } from "./Channels";
import { MemberList } from "./MemberPicker";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { options, policy, type Rule, type Policy } from "../../../../../packages/core/src/security/schema";
import { type SecurityData } from "../../api";
import { Button } from "../../components/ui";
import { Group, SaveBar, type Props, Checklist } from "./Fields";

export const ruleNames: Record<Rule, Key> = {
  honeypot: "Honeypot",
  spam: "Spam & duplicates",
  mentions: "Mass mentions",
  invite: "Discord invites",
  phishing: "Blocked domains",
  raid: "Raid protection",
  young: "Account age",
  bots: "Bot protection",
  nuke: "Anti-Nuke",
};
const actions = {
  off: "Off",
  monitor: "Monitor only",
  delete: "Delete the message",
  timeout: "Timeout",
  kick: "Kick",
  ban: ["BAN", "Ban"],
};
const keys = Object.keys(ruleNames) as Rule[];
type Field = keyof Pick<
  Policy,
  "burst" | "seconds" | "duplicates" | "mentionCount" | "ageHours" | "joins" | "joinSeconds" | "changes" | "minutes"
>;
const fields: Record<Field, [Key, number, number]> = {
  burst: ["Number of messages", 2, 100],
  seconds: ["Window (s)", 1, 60],
  duplicates: ["Duplicates", 2, 100],
  mentionCount: ["Recipients", 1, 100],
  ageHours: ["Minimum age (h)", 1, 8760],
  joins: ["Number of joins", 2, 500],
  joinSeconds: ["Window (s)", 1, 300],
  changes: ["Changes in 30s", 2, 100],
  minutes: ["Timeout (min)", 1, 40320],
};
const limits: Partial<Record<Rule, Field[]>> = {
  spam: ["burst", "duplicates", "seconds"],
  mentions: ["mentionCount"],
  raid: ["joins", "joinSeconds"],
  young: ["ageHours"],
  nuke: ["changes"],
};
type Editor = Props & { v: Policy; patch: (v: Partial<Policy>) => void; channels: { id: string; name: string }[] };
function NumberField({ t, v, patch, field }: Editor & { field: Field }) {
  const [name, min, max] = fields[field];
  return (
    <label>
      {t(name)}
      <input
        type="number"
        required
        min={min}
        max={max}
        value={v[field] || ""}
        onChange={(e) => patch({ [field]: Number(e.target.value) })}
      />
    </label>
  );
}
const groups: [Key, Rule[]][] = [
  ["Posts", ["spam", "mentions", "invite", "phishing", "honeypot"]],
  ["Joining", ["raid", "young", "bots"]],
  ["Admin actions", ["nuke"]],
];
const notes: Record<Rule, Key> = {
  honeypot: "Treats anyone posting in a decoy channel as spam.",
  spam: "Detects bursts and repeated messages.",
  mentions: "Detects mass pings, including @everyone and @here.",
  invite: "Detects Discord invite links, including this server's.",
  phishing: "Detects links to listed domains and their subdomains.",
  raid: "Applies to newcomers once a join spike passes the threshold.",
  young: "Detects newly created accounts joining.",
  bots: "Detects added bots. Exclude allowed bot IDs under Alerts and exclusions.",
  nuke: "Detects bursts of destructive admin actions by one actor.",
};
const TABS = ["Protection rules", "Alerts and exclusions", "Detections", "Lockdown"] as const;
function Rules(props: Editor) {
  const { t, v, patch } = props;
  return (
    <div className="sections">
      {groups.map(([group, rules]) => (
        <section key={group}>
          <h2 className="section-title">{t(group)}</h2>
          <div className="rule-list">
            {rules.map((k) => (
              <div key={k} className="rule-item" data-on={v[k] !== "off" || undefined}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3>{t(ruleNames[k])}</h3>
                    <p>{t(notes[k])}</p>
                  </div>
                  <select
                    className="!w-auto min-w-32 shrink-0"
                    aria-label={t(ruleNames[k])}
                    value={v[k]}
                    onChange={(e) =>
                      patch({
                        [k]: e.target.value,
                        ...(k === "honeypot"
                          ? {
                              trap: e.target.value === "off" ? undefined : (v.trap ?? "new"),
                              clean: !["off", "monitor"].includes(e.target.value) && v.clean,
                            }
                          : {}),
                      })
                    }
                  >
                    {options[k].map((a) => (
                      <option key={a} value={a}>
                        {t(actions[a as keyof typeof actions] as Key)}
                      </option>
                    ))}
                  </select>
                </div>
                {v[k] !== "off" && (k === "honeypot" || k === "phishing" || limits[k]) && (
                  <div className="rule-options">
                    {k === "honeypot" && (
                      <>
                        <label>
                          {t("Honeypot channel")}
                          <ChannelPicker
                            data={props.data}
                            t={t}
                            value={v.trap ?? "new"}
                            change={(trap) => patch({ trap })}
                            extra={["new", t("Create #do-not-post")]}
                          />
                        </label>
                        {v.honeypot !== "monitor" && (
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={v.clean}
                              onChange={(e) => patch({ clean: e.target.checked })}
                            />
                            {t("Also delete up to 10 previous posts in the last {seconds}s", { seconds: v.seconds })}
                          </label>
                        )}
                      </>
                    )}
                    {k === "phishing" && (
                      <ListInput
                        t={t}
                        value={v.domains}
                        label={t("Domains")}
                        change={(domains) => patch({ domains })}
                      />
                    )}
                    {limits[k] && (
                      <div className="grid gap-3 sm:grid-cols-3">
                        {limits[k].map((field) => (
                          <NumberField key={field} {...props} field={field} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
function ListInput({
  label,
  value,
  change,
  t,
}: {
  label: string;
  value: string[];
  change: (a: string[]) => void;
  t: T;
}) {
  return (
    <label>
      {label}
      <textarea
        rows={3}
        defaultValue={value.join("\n")}
        placeholder={t("One per line")}
        onChange={(e) => change(e.target.value.split(/[\s,]+/).filter(Boolean))}
      />
    </label>
  );
}
function Settings(props: Editor) {
  const { v, t, patch, channels, data } = props;
  return (
    <div className="stack">
      <Group title={t("Alerts & isolation")}>
        <label>
          {t("Staff alerts")}
          <small className="text-muted">{t("Where detections are reported. Choose a staff-only channel.")}</small>
          <ChannelPicker
            data={data}
            t={t}
            value={v.log ?? ""}
            change={(log) => patch({ log: log || undefined })}
            empty={t("History only")}
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={v.dm} onChange={(e) => patch({ dm: e.target.checked })} />
          {t("DM affected users")}
        </label>
        <NumberField {...props} field="minutes" />
      </Group>
      <Group title={t("Exclusions")} description={t("These are never checked by any rule.")}>
        <div className="grid w-full gap-2">
          <h3 className="font-medium">{t("Members & bots")}</h3>
          <MemberList
            id={props.id}
            t={t}
            value={v.users}
            label={t("Excluded members & bots")}
            change={(users) => patch({ users })}
          />
        </div>
        {(["roles", "channels"] as const).map((k) => (
          <div key={k}>
            <h3 className="mb-2 font-medium">{k === "roles" ? t("Roles") : t("Channels")}</h3>
            <Checklist
              items={
                k === "roles"
                  ? data.roles.flatMap((r) => (r.id && r.id !== props.id ? [{ id: r.id, name: r.name }] : []))
                  : channels
              }
              selected={v[k]}
              change={(ids) => patch({ [k]: ids })}
            />
          </div>
        ))}
      </Group>
    </div>
  );
}
function Lock({ channels, locked, t, plan }: Pick<Editor, "channels" | "t" | "plan"> & { locked: string[] }) {
  const [selected, set] = useState<string[]>([]);
  const [unlock, mode] = useState(!!locked.length);
  const targets = channels.filter((c) => locked.includes(c.id) === unlock);
  return (
    <div className="stack">
      <p>
        {t(
          "Restricts @everyone posting and thread creation. Admins and explicit allows remain. Unlock restores saved permissions without overwriting later changes.",
        )}
      </p>
      <div className="switcher">
        {[false, true].map((u) => (
          <button
            key={String(u)}
            aria-pressed={unlock === u}
            onClick={() => {
              mode(u);
              set([]);
            }}
          >
            {u ? `${t("Unlock")} (${locked.length})` : t("Lock")}
          </button>
        ))}
      </div>
      <Checklist items={targets} selected={selected} change={set} />
      <Button
        disabled={!selected.length}
        onClick={() => plan({ action: unlock ? "unlock" : "lock", channels: selected }, "security")}
      >
        {t("Review changes")}
      </Button>
    </div>
  );
}
const outcomeLabels: Record<string, Key> = {
  pending: "Responding",
  monitor: "Monitor only",
  protected: "Protected",
  delete: "Delete the message",
  timeout: "Timeout",
  kick: "Kick",
  ban: "Ban",
  dm: "DM",
  clean: "Recent messages deleted",
  failed: "Failed",
  log: "Notice",
  "already restricted": "Already restricted",
};
export const outcomeText = (outcome: string, t: T) =>
  outcome
    .split(", ")
    .map((part) =>
      outcomeLabels[part]
        ? t(outcomeLabels[part])
        : part
            .split(" ")
            .map((word) => lookup(t, outcomeLabels, word))
            .join(" "),
    )
    .join(" / ");
function History({
  t,
  events,
  days,
  change,
  plan,
  channels,
  id,
}: {
  t: T;
  channels: { id: string; name: string }[];
  id: string;
  events: SecurityData["events"];
  days: number;
  change: (v: number) => void;
  plan: Props["plan"];
}) {
  return (
    <div className="stack">
      <div className="flex gap-3 items-center">
        <span>{t("Last 100")}</span>
        <div className="switcher">
          {[7, 30].map((n) => (
            <button key={n} aria-pressed={days === n} onClick={() => change(n)}>
              {t("{d} days", { d: n })}
            </button>
          ))}
        </div>
      </div>
      {!events.length && <p>{t("No detections.")}</p>}
      <div>
        {events.map((e) => (
          <div key={e.id} className="py-4 border-b border-border">
            <p className="text-muted text-xs">
              {new Date(e.createdAt).toLocaleString(t.lang)} ·{" "}
              <Link className="link" to={`/dashboard/${id}/members?user=${e.userId}`}>
                {t("View member")}
              </Link>
              {e.channelId && " · #" + (channels.find((c) => c.id === e.channelId)?.name ?? e.channelId)}
            </p>
            <p className="font-semibold">
              {e.rule
                .split(",")
                .map((r) => lookup(t, ruleNames, r))
                .join(" / ")}
            </p>
            <p>{outcomeText(e.outcome, t)}</p>
            {e.outcome.split(", ").includes("timeout") && (
              <button
                className="link"
                onClick={async () => {
                  if (
                    await ask({
                      title: t("Prepare timeout removal?"),
                      body: t("Timeouts set later for other reasons are removed too."),
                      action: t("Prepare"),
                    })
                  )
                    plan({ user: e.userId, action: "remove_timeout", reason: "Security review " + e.id }, "timeout");
                }}
              >
                {t("Review timeout removal")}
              </button>
            )}
            {e.outcome.split(", ").includes("ban") && (
              <button
                className="link"
                onClick={() => plan({ user: e.userId, action: "unban", reason: "Security review " + e.id }, "timeout")}
              >
                {t("Review unban")}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
export default function Security(props: Props) {
  const { t, data, plan } = props;

  const [tab, select] = useState(0);
  const [days, change] = useState(7);
  const [error, fail] = useState(false);
  const source = useGuildReads().security;
  const [info, set] = useState(() => source.peek(days));
  const [v, edit] = useState(() => info?.config);
  useEffect(() => {
    let live = true;
    fail(false);
    source.get(days).then(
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
  }, [source, days]);
  if (error) return <p role="alert">{t("Could not load settings. Check administrator permissions.")}</p>;
  if (!info || !v) return <Pending />;
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])].flatMap((c) =>
    c.type === "text" && c.id ? [{ id: c.id, name: c.name }] : [],
  );
  const patch = (delta: Partial<Policy>) => edit((old) => ({ ...old!, ...delta }));
  const editor = { ...props, v, patch, channels };
  const parsed = policy.safeParse(v);
  const dirty = JSON.stringify(v) !== JSON.stringify(info.config);
  const field = parsed.error?.issues[0]?.path[0] as keyof Policy | undefined;
  const fieldName =
    field && (field in ruleNames ? ruleNames[field as Rule] : field in fields ? fields[field as Field][0] : undefined);
  const problem = parsed.success
    ? undefined
    : fieldName
      ? t("Check the input: {field}", { field: t(fieldName) })
      : t("Check your input");
  const warnings = [
    ...(info.intents && !info.intents.messageContent
      ? [t("Message Content Intent is off, so message text can't be checked.")]
      : []),
    ...(info.intents && !info.intents.members ? [t("Server Members Intent is off, so joins can't be detected.")] : []),
    ...(info.missing.length
      ? [t("The bot is missing these permissions: {permissions}", { permissions: info.missing.join(", ") })]
      : []),
  ];
  return (
    <div className="tabbed">
      <div className="switcher flex-wrap">
        {TABS.map((name, i) => (
          <button key={name} aria-pressed={i === tab} onClick={() => select(i)}>
            {t(name)}
          </button>
        ))}
      </div>
      {tab === 2 ? (
        <History {...{ t, days, change, plan, channels }} id={props.id} events={info.events} />
      ) : tab === 3 ? (
        <Lock {...{ t, channels, plan }} locked={info.locked} />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(220px,32%)]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (parsed.success) plan({ action: "configure", config: parsed.data, previous: info.config }, "security");
            }}
          >
            {tab === 0 ? <Rules {...editor} /> : <Settings {...editor} />}
            <SaveBar t={t} dirty={dirty} error={problem} discard={() => edit(info.config)} />
          </form>
          <aside className="rule-summary space-y-4 text-muted lg:sticky lg:top-8 self-start">
            <div>
              <h2 className="text-text">{t("Active rules")}</h2>
              <p className="mt-1 text-text text-2xl font-semibold">
                {keys.filter((k) => info.config[k] !== "off").length} / {keys.length}
              </p>
            </div>
            {warnings.map((w) => (
              <p key={w} className="notice warn">
                {w}
              </p>
            ))}
            <dl className="space-y-2">
              <div>
                <dt className="text-text font-medium">{t("Monitor")}</dt>
                <dd>{t("Records and alerts without deleting or restricting.")}</dd>
              </div>
              <div>
                <dt className="text-text font-medium">{t("Delete / Timeout")}</dt>
                <dd>{t("Deletes the message. Timeout isolates the member.")}</dd>
              </div>
            </dl>
            <details>
              <summary className="cursor-pointer text-text">
                {t("Administrator roles")} ({info.admins.length})
              </summary>
              <p className="mt-2">{info.admins.join(", ") || "—"}</p>
              <p className="mt-2 text-xs">{t("Administrators are never checked.")}</p>
            </details>
          </aside>
        </div>
      )}
    </div>
  );
}
