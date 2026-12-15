import { Search, ChevronRight, ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { ApiError, guildApi, type Directory, type Profile } from "../../api";
import { Button } from "../../components/ui";
import { Review, type Props } from "./Fields";
import { Pending } from "./Pending";
import { outcomeText, ruleNames } from "./Security";
import type { Rule } from "../../../../../packages/core/src/security/schema";

type Detail = Props & { profile: Profile; user: string };
const date = (value?: string | null) => (value ? new Date(value).toLocaleString() : "—");
function Actions({ profile, user, data, id, ja, plan }: Detail) {
  const [action, choose] = useState(profile.member ? "warn" : "unban");
  const labels: Record<string, string> = {
    warn: ja ? "警告を記録" : "Record warning",
    note: ja ? "スタッフメモ" : "Staff note",
    add_roles: ja ? "ロール付与" : "Add role",
    remove_roles: ja ? "ロール解除" : "Remove role",
    timeout: ja ? "タイムアウト" : "Timeout",
    remove_timeout: ja ? "タイムアウト解除" : "Remove timeout",
    kick: ja ? "キック" : "Kick",
    ban: "BAN",
    unban: ja ? "BAN解除" : "Unban",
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
        {ja ? "操作" : "Action"}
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
              {ja ? "加算点数" : "Add points"}
              <input required type="number" min={1} max={100} defaultValue={1} name="points" />
            </label>
            <label>
              {ja ? "有効日数" : "Days"}
              <input type="number" min={0} max={3650} placeholder={ja ? "標準設定" : "Default"} name="days" />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="dm" />
            {ja ? "本人にDMで警告する" : "Send a DM warning"}
          </label>
          <small className="text-muted">
            {ja ? "点数の基準による対応も変更案に表示します。" : "The plan also shows threshold actions."}
          </small>
        </>
      )}
      {action === "timeout" && (
        <label>
          {ja ? "時間（分）" : "Minutes"}
          <input required type="number" name="minutes" defaultValue={10} min={1} max={40320} />
        </label>
      )}
      {action.endsWith("_roles") && (
        <label>
          {ja ? "ロール" : "Role"}
          <select name="roles" required defaultValue="" key={action}>
            <option disabled value="">
              {ja ? "選択してください" : "Choose a role"}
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
        {action === "note" ? (ja ? "管理者のみ閲覧可能" : "Administrators only") : ja ? "理由" : "Reason"}
        <textarea key={action} required rows={3} name="reason" maxLength={400} />
      </label>
      <Review ja={ja} />
    </form>
  );
}
function Records({ profile: p, user, ja, plan }: Detail) {
  const [tab, select] = useState(0);
  const tabs = ja ? ["警告・メモ", "処罰・ロール", "検知", "チケット"] : ["Cases", "Actions", "Alerts", "Tickets"];
  const empty = <p className="text-muted">{ja ? "記録はありません。" : "No records."}</p>;
  const names: Record<string, string> = {
    ban_member: "BAN",
    kick_member: "キック",
    unban_member: "BAN解除",
    add_member_role: "ロール付与",
    remove_member_role: "ロール解除",
    update_member: "メンバー更新",
  };
  return (
    <div className="space-y-4">
      <div className="switcher flex-wrap">
        {tabs.map((t, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>
            {t}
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
                <strong>
                  {r.kind === "note" ? (ja ? "スタッフメモ" : "Note") : (ja ? "警告" : "Warning") + " +" + r.points}
                </strong>
                {r.revokedAt ? (
                  <span className="status">{ja ? "取消済み" : "Revoked"}</span>
                ) : expired ? (
                  <span className="status">{ja ? "期限切れ" : "Expired"}</span>
                ) : (
                  <button className="link" onClick={() => plan({ action: "revoke", caseId: r.id, user }, "staff")}>
                    {ja ? "取り消す" : "Revoke"}
                  </button>
                )}
              </div>
              <p className="whitespace-pre-wrap">{r.reason}</p>
              {r.outcome === "review" && !expired && !r.revokedAt && (
                <strong>{ja ? "BAN審査対象" : "Ban review required"}</strong>
              )}
              <p className="text-xs text-muted">
                {date(r.createdAt)} · {r.actorId}
              </p>
              {r.expiresAt && (
                <p className="text-xs text-muted">
                  {ja ? "期限" : "Expires"} · {date(r.expiresAt)}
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
                ? ja
                  ? "タイムアウト解除"
                  : "Timeout removed"
                : r.minutes
                  ? (ja ? "タイムアウト " : "Timeout ") + r.minutes + (ja ? "分" : " min")
                  : ja
                    ? (names[r.action] ?? r.action)
                    : r.action}
            </strong>{" "}
            {r.role}
            <p>{r.reason}</p>
            <p className="text-xs text-muted">
              {date(r.at)} · {r.actor}
            </p>
          </div>
        ))}
      {tab === 2 &&
        p.alerts.map((a) => (
          <div key={a.id} className="border-b border-border pb-3 last:border-0">
            <strong>{ruleNames[a.rule as Rule]?.[ja ? 0 : 1] ?? a.rule}</strong>
            <span className="text-muted"> · {outcomeText(a.outcome, ja)}</span>
            <p className="text-xs text-muted">{date(a.createdAt)}</p>
          </div>
        ))}
      {tab === 3 &&
        p.opened.map((t) => (
          <div key={t.number} className="border-b border-border pb-3 last:border-0">
            <strong>#{t.number}</strong> {t.type}{" "}
            <span className="status" data-tone={t.status === "open" ? "warn" : undefined}>
              {t.status === "open" ? (ja ? "対応中" : "Open") : ja ? "完了" : "Closed"}
            </span>
            <p className="text-xs text-muted">{date(t.at)}</p>
          </div>
        ))}
    </div>
  );
}
function Overview(props: Detail) {
  const { profile: p, user, data, ja } = props;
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
              <h2 className="text-lg">
                {p.member?.nick ?? p.member?.name ?? (ja ? "サーバーにいません" : "Not a member")}
              </h2>
              <p className="text-muted font-mono text-xs">
                {p.member?.name && "@" + p.member.name + " · "}
                {user}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-muted text-xs">{ja ? "有効な違反点数" : "Active points"}</p>
            <p className={"text-2xl font-semibold" + (p.total ? " text-warn" : "")}>{p.total}</p>
          </div>
        </div>
        {timedOut && (
          <p className="notice warn">
            {ja ? "タイムアウト中 · " : "Timed out until "}
            {date(p.member!.until)}
            {ja && " まで"}
          </p>
        )}
        <dl className="profile-facts">
          <div>
            <dt>{ja ? "アカウント作成" : "Created"}</dt>
            <dd>{date(p.created)}</dd>
          </div>
          {p.member && (
            <div>
              <dt>{ja ? "参加" : "Joined"}</dt>
              <dd>{date(p.member.joined)}</dd>
            </div>
          )}
        </dl>
        {p.member && (
          <div className="flex flex-wrap gap-1.5">
            {p.member.roles.length === 0 && <span className="text-muted">{ja ? "ロールなし" : "No roles"}</span>}
            {p.member.roles.map((r) => {
              const role = data.roles.find((x) => x.id === r);
              return (
                <span key={r} className="role-chip" title={r}>
                  <span className="role-dot" style={{ background: role?.color ?? "var(--muted)" }} />
                  {role?.name ?? (ja ? "連携ロール" : "Integration role")}
                </span>
              );
            })}
          </div>
        )}
      </div>
      <div className="split">
        <section>
          <h2>{ja ? "対応する" : "Take action"}</h2>
          <Actions {...props} />
        </section>
        <section>
          <h2>{ja ? "記録" : "History"}</h2>
          <Records {...props} />
        </section>
      </div>
    </div>
  );
}
type Row = Directory["members"][number];
function MemberRow({ row, data, ja, open }: Props & { row: Row; open: () => void }) {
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
            {ja ? "タイムアウト中" : "Timed out"}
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
      <small className="member-joined text-muted">{row.joined ? new Date(row.joined).toLocaleDateString() : "—"}</small>
      <ChevronRight size={16} aria-hidden />
    </button>
  );
}
function MemberList(props: Props & { open: (user: string) => void }) {
  const { id, ja, open } = props;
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
    const t = setTimeout(() => apply(query.trim()), 350);
    return () => clearTimeout(t);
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
            aria-label={ja ? "メンバー検索" : "Find member"}
            maxLength={32}
            placeholder={ja ? "名前で絞り込む・Discord IDで開く" : "Filter by name or open by Discord ID"}
            value={query}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      </form>
      {problem === "intent" && (
        <p className="notice warn">
          {ja
            ? "全員の一覧を出すには、Developer Portal → Bot で「Server Members Intent」をオンにしてください。名前での検索はこのままでも使えます。"
            : "Turn on the Server Members Intent in the Developer Portal to list everyone. Searching by name still works."}
        </p>
      )}
      {problem === "error" && (
        <p className="notice danger">
          {ja
            ? "メンバーを取得できませんでした。権限を確認してください。"
            : "Could not load members. Check permissions."}
        </p>
      )}
      {!sorted ? (
        <Pending />
      ) : (
        <>
          <p className="text-muted text-sm">
            {search
              ? ja
                ? `「${search}」の検索結果 ${sorted.length}人`
                : `${sorted.length} matches for "${search}"`
              : ja
                ? `${sorted.length}人を表示中`
                : `Showing ${sorted.length}`}
          </p>
          {sorted.length === 0 && !problem && (
            <p className="empty">
              {ja
                ? "見つかりませんでした。名前の一部かDiscord IDで探してください。"
                : "No matches. Try part of a name or a Discord ID."}
            </p>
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
              {loading ? (ja ? "読み込み中…" : "Loading…") : ja ? "さらに表示" : "Load more"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
export function Members(props: Props) {
  const { id, ja } = props;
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
        {ja ? "メンバー一覧" : "All members"}
      </button>
      {error ? (
        <p className="notice danger">
          {ja
            ? "このユーザーを表示できません。権限とユーザーIDを確認してください。"
            : "Cannot show this user. Check permissions and user ID."}
        </p>
      ) : profile ? (
        <Overview key={user} {...props} user={user} profile={profile} />
      ) : (
        <Pending />
      )}
    </div>
  );
}
