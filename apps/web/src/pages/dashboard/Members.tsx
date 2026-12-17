import { lookup, type Key, type T } from "../../i18n";
import { Search, ChevronRight, ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { ApiError, guildApi, type Directory, type Profile } from "../../api";
import { Button } from "../../components/ui";
import { Review, type Props } from "./Fields";
import { Pending } from "./Pending";
import { outcomeText, RULES } from "../../../../../packages/core/src/labels";

type Detail = Props & { profile: Profile; user: string };
const date = (t: T, value?: string | null) => (value ? new Date(value).toLocaleString(t.lang) : "—");
function Actions({ profile, user, data, id, t, plan }: Detail) {
  const [action, choose] = useState(profile.member ? "warn" : "unban");
  const labels: Record<string, string> = {
    warn: t("Record warning"),
    note: t("Staff note"),
    add_roles: t("Add role"),
    remove_roles: t("Remove role"),
    timeout: t("Timeout"),
    remove_timeout: t("Remove timeout"),
    kick: t("Kick"),
    ban: "BAN",
    unban: t("Unban"),
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const base = { action, user, reason: f.get("reason") };
        if (action === "warn")
          plan(
            {
              ...base,
              points: Number(f.get("points")),
              days: f.get("days") ? Number(f.get("days")) : undefined,
              dm: f.has("dm"),
            },
            "staff",
          );
        else if (action === "note") plan(base, "staff");
        else if (["timeout", "remove_timeout", "unban"].includes(action))
          plan({ ...base, minutes: Number(f.get("minutes")) }, "timeout");
        else plan({ ...base, roles: f.getAll("roles") }, "member");
      }}
    >
      <label>
        {t("Action")}
        <select value={action} onChange={(e) => choose(e.target.value)}>
          {Object.entries(labels)
            .filter(([k]) => (profile.member ? k !== "unban" : k === "unban"))
            .map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
        </select>
      </label>
      {action === "warn" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label>
              {t("Add points")}
              <input required type="number" min={1} max={100} defaultValue={1} name="points" />
            </label>
            <label>
              {t("Days")}
              <input type="number" min={0} max={3650} placeholder={t("Default")} name="days" />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="dm" />
            {t("Send a DM warning")}
          </label>
          <small className="text-muted">{t("The plan also shows threshold actions.")}</small>
        </>
      )}
      {action === "timeout" && (
        <label>
          {t("Minutes")}
          <input required type="number" name="minutes" defaultValue={10} min={1} max={40320} />
        </label>
      )}
      {action.endsWith("_roles") && (
        <label>
          {t("Role")}
          <select name="roles" required defaultValue="" key={action}>
            <option disabled value="">
              {t("Choose a role")}
            </option>
            {data.roles
              .filter(
                (r) => r.id && r.id !== id && profile.member?.roles.includes(r.id) === (action === "remove_roles"),
              )
              .map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name}
                </option>
              ))}
          </select>
        </label>
      )}
      <label>
        {action === "note" ? t("Administrators only") : t("Reason")}
        <textarea key={action} required rows={3} name="reason" maxLength={400} />
      </label>
      <Review t={t} />
    </form>
  );
}
const TABS = ["Cases", "Actions", "Alerts", "Tickets"] as const;
const ACTIONS: Record<string, Key> = {
  ban_member: "Ban",
  kick_member: "Kick",
  unban_member: "Unban",
  add_member_role: "Role given",
  remove_member_role: "Role removed",
  update_member: "Member changed",
};
function Records({ profile: p, user, t, plan }: Detail) {
  const [tab, select] = useState(0);
  const empty = <p className="text-muted">{t("No records.")}</p>;
  return (
    <div className="space-y-4">
      <div className="switcher flex-wrap">
        {TABS.map((name, i) => (
          <button key={name} aria-pressed={tab === i} onClick={() => select(i)}>
            {t(name)}
          </button>
        ))}
      </div>
      {[p.records, p.history, p.alerts, p.opened][tab]?.length === 0 && empty}
      {tab === 0 &&
        p.records.map((r) => {
          const expired = !!r.expiresAt && Date.parse(r.expiresAt) <= Date.now();
          return (
            <div key={r.id} className="border-b border-border pb-4 space-y-1">
              <div className="flex justify-between flex-wrap gap-2">
                <strong>{r.kind === "note" ? t("Note") : `${t("Warning")} +${r.points}`}</strong>
                {r.revokedAt ? (
                  <span className="status">{t("Revoked")}</span>
                ) : expired ? (
                  <span className="status">{t("Expired")}</span>
                ) : (
                  <button className="link" onClick={() => plan({ action: "revoke", caseId: r.id, user }, "staff")}>
                    {t("Revoke")}
                  </button>
                )}
              </div>
              <p className="whitespace-pre-wrap">{r.reason}</p>
              {r.outcome === "review" && !expired && !r.revokedAt && <strong>{t("Ban review required")}</strong>}
              <p className="text-xs text-muted">
                {date(t, r.createdAt)} · {r.actorId}
              </p>
              {r.expiresAt && (
                <p className="text-xs text-muted">
                  {t("Expires")} · {date(t, r.expiresAt)}
                </p>
              )}
            </div>
          );
        })}
      {tab === 1 &&
        p.history.map((r, i) => (
          <div key={i} className="border-b border-border pb-3 last:border-0">
            <strong>
              {r.minutes === null
                ? t("Timeout removed")
                : r.minutes
                  ? t("Timeout: {minutes} min", { minutes: r.minutes })
                  : lookup(t, ACTIONS, r.action)}
            </strong>{" "}
            {r.role}
            <p>{r.reason}</p>
            <p className="text-xs text-muted">
              {date(t, r.at)} · {r.actor}
            </p>
          </div>
        ))}
      {tab === 2 &&
        p.alerts.map((a) => (
          <div key={a.id} className="border-b border-border pb-3 last:border-0">
            <strong>{lookup(t, RULES, a.rule)}</strong>
            <span className="text-muted"> · {outcomeText(a.outcome, t)}</span>
            <p className="text-xs text-muted">{date(t, a.createdAt)}</p>
          </div>
        ))}
      {tab === 3 &&
        p.opened.map((ticket) => (
          <div key={ticket.number} className="border-b border-border pb-3 last:border-0">
            <strong>#{ticket.number}</strong> {ticket.type}{" "}
            <span className="status" data-tone={ticket.status === "open" ? "warn" : undefined}>
              {ticket.status === "open" ? t("In progress") : t("Closed")}
            </span>
            <p className="text-xs text-muted">{date(t, ticket.at)}</p>
          </div>
        ))}
    </div>
  );
}
function Overview(props: Detail) {
  const { profile: p, user, data, t } = props;
  const timedOut = p.member?.until && Date.parse(p.member.until) > Date.now();
  return (
    <div className="space-y-6">
      <div className="panel p-5 space-y-4">
        <div className="flex justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            {p.member && (
              <img className="member-avatar large" src={p.member.avatar} alt="" referrerPolicy="no-referrer" />
            )}
            <div className="min-w-0">
              <h2 className="text-lg">{p.member?.nick ?? p.member?.name ?? t("Not a member")}</h2>
              <p className="text-muted font-mono text-xs">
                {p.member?.name && "@" + p.member.name + " · "}
                {user}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-muted text-xs">{t("Active points")}</p>
            <p className={"text-2xl font-semibold" + (p.total ? " text-warn" : "")}>{p.total}</p>
          </div>
        </div>
        {timedOut && <p className="notice warn">{t("Timed out until {time}", { time: date(t, p.member!.until) })}</p>}
        <dl className="profile-facts">
          <div>
            <dt>{t("Account created")}</dt>
            <dd>{date(t, p.created)}</dd>
          </div>
          {p.member && (
            <div>
              <dt>{t("Joined")}</dt>
              <dd>{date(t, p.member.joined)}</dd>
            </div>
          )}
        </dl>
        {p.member && (
          <div className="flex flex-wrap gap-1.5">
            {p.member.roles.length === 0 && <span className="text-muted">{t("No roles")}</span>}
            {p.member.roles.map((r) => {
              const role = data.roles.find((x) => x.id === r);
              return (
                <span key={r} className="role-chip" title={r}>
                  <span className="role-dot" style={{ background: role?.color ?? "var(--muted)" }} />
                  {role?.name ?? t("Integration role")}
                </span>
              );
            })}
          </div>
        )}
      </div>
      <div className="split">
        <section>
          <h2>{t("Take action")}</h2>
          <Actions {...props} />
        </section>
        <section>
          <h2>{t("Records")}</h2>
          <Records {...props} />
        </section>
      </div>
    </div>
  );
}
type Row = Directory["members"][number];
function MemberRow({ row, data, t, open }: Props & { row: Row; open: () => void }) {
  const roles = data.roles.filter((r) => r.id && row.roles.includes(r.id));
  const timedOut = row.until && Date.parse(row.until) > Date.now();
  return (
    <button className="member-row" onClick={open}>
      <img className="member-avatar" src={row.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" />
      <span className="min-w-0">
        <strong className="truncate">{row.name}</strong>
        {row.bot && <span className="status">BOT</span>}
        {timedOut && (
          <span className="status" data-tone="warn">
            {t("Timed out")}
          </span>
        )}
        <small className="block truncate text-muted">@{row.username}</small>
      </span>
      <span className="member-roles">
        {roles.slice(0, 3).map((r) => (
          <span key={r.id} className="role-chip">
            <span className="role-dot" style={{ background: r.color ?? "var(--muted)" }} />
            {r.name}
          </span>
        ))}
        {roles.length > 3 && <span className="text-muted text-xs">+{roles.length - 3}</span>}
      </span>
      <small className="member-joined text-muted">
        {row.joined ? new Date(row.joined).toLocaleDateString(t.lang) : "—"}
      </small>
      <ChevronRight size={16} aria-hidden />
    </button>
  );
}
function MemberList(props: Props & { open: (user: string) => void }) {
  const { id, t, open } = props;
  const [query, set] = useState("");
  const [search, apply] = useState("");
  const [rows, list] = useState<Row[]>();
  const [next, more] = useState<string | null>(null);
  const [loading, wait] = useState(false);
  const [problem, fail] = useState<"intent" | "error">();
  async function load(q: string, after?: string) {
    wait(true);
    fail(undefined);
    try {
      const r = await guildApi(id).directory(q, after);
      list((old) => (after ? [...(old ?? []), ...r.members] : r.members));
      more(r.next);
    } catch (e) {
      fail(e instanceof ApiError && e.status === 409 ? "intent" : "error");
      if (!after) list([]);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void load(search);
  }, [id, search]);
  useEffect(() => {
    const timer = setTimeout(() => apply(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);
  const sorted = rows && [...rows].sort((a, b) => Number(a.bot) - Number(b.bot));
  return (
    <div className="space-y-4">
      <form
        className="member-find"
        onSubmit={(e) => {
          e.preventDefault();
          const q = query.trim();
          if (/^\d{17,20}$/.test(q)) open(q);
          else apply(q);
        }}
      >
        <label className="search">
          <Search size={17} aria-hidden />
          <input
            aria-label={t("Find member")}
            maxLength={32}
            placeholder={t("Filter by name or open by Discord ID")}
            value={query}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      </form>
      {problem === "intent" && (
        <p className="notice warn">
          {t(
            "Turn on the Server Members Intent in the Developer Portal to list everyone. Searching by name still works.",
          )}
        </p>
      )}
      {problem === "error" && <p className="notice danger">{t("Could not load members. Check permissions.")}</p>}
      {!sorted ? (
        <Pending />
      ) : (
        <>
          <p className="text-muted text-sm">
            {search
              ? t('{sorted} matches for "{search}"', { sorted: sorted.length, search })
              : t("Showing {sorted}", { sorted: sorted.length })}
          </p>
          {sorted.length === 0 && !problem && (
            <p className="empty">{t("No matches. Try part of a name or a Discord ID.")}</p>
          )}
          {sorted.length > 0 && (
            <div className="records">
              {sorted.map((r) => (
                <MemberRow key={r.id} {...props} row={r} open={() => open(r.id)} />
              ))}
            </div>
          )}
          {next && (
            <Button variant="ghost" disabled={loading} onClick={() => void load(search, next)}>
              {loading ? t("Loading…") : t("Load more")}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
export function Members(props: Props) {
  const { id, t } = props;
  const [params, navigate] = useSearchParams();
  const user = params.get("user") ?? "";
  const [profile, show] = useState<Profile>();
  const [error, fail] = useState(false);
  useEffect(() => {
    let live = true;
    show(undefined);
    fail(false);
    if (user)
      guildApi(id)
        .profile(user)
        .then(
          (r) => {
            if (live) show(r);
          },
          () => {
            if (live) fail(true);
          },
        );
    return () => {
      live = false;
    };
  }, [id, user]);
  if (!user) return <MemberList {...props} open={(u) => navigate({ user: u })} />;
  return (
    <div className="space-y-5">
      <button className="back-link" onClick={() => navigate({})}>
        <ChevronLeft size={16} aria-hidden />
        {t("All members")}
      </button>
      {error ? (
        <p className="notice danger">{t("Cannot show this user. Check permissions and user ID.")}</p>
      ) : profile ? (
        <Overview key={user} {...props} user={user} profile={profile} />
      ) : (
        <Pending />
      )}
    </div>
  );
}
