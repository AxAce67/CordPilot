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

export const ruleNames: Record<Rule, [string, string]> = {
  honeypot: ["ハニーポット", "Honeypot"],
  spam: ["連投・重複投稿", "Spam & duplicates"],
  mentions: ["大量メンション", "Mass mentions"],
  invite: ["招待リンク", "Discord invites"],
  phishing: ["危険なリンク", "Blocked domains"],
  raid: ["大量参加", "Raid protection"],
  young: ["新しいアカウント", "Account age"],
  bots: ["Botの追加", "Bot protection"],
  nuke: ["管理操作の急増", "Anti-Nuke"],
};
const actions = {
  off: ["オフ", "Off"],
  monitor: ["監視のみ", "Monitor"],
  delete: ["投稿を削除", "Delete"],
  timeout: ["一時隔離", "Timeout"],
  kick: ["キック", "Kick"],
  ban: ["BAN", "Ban"],
};
const keys = Object.keys(ruleNames) as Rule[];
type Field = keyof Pick<
  Policy,
  "burst" | "seconds" | "duplicates" | "mentionCount" | "ageHours" | "joins" | "joinSeconds" | "changes" | "minutes"
>;
const fields: Record<Field, [string, string, number, number]> = {
  burst: ["投稿数", "Messages", 2, 100],
  seconds: ["集計時間（秒）", "Window (s)", 1, 60],
  duplicates: ["同じ本文の投稿数", "Duplicates", 2, 100],
  mentionCount: ["宛先数", "Recipients", 1, 100],
  ageHours: ["作成からの時間未満", "Minimum age (h)", 1, 8760],
  joins: ["参加人数", "Joins", 2, 500],
  joinSeconds: ["集計時間（秒）", "Window (s)", 1, 300],
  changes: ["30秒間の操作数", "Changes in 30s", 2, 100],
  minutes: ["隔離時間（分）", "Timeout (min)", 1, 40320],
};
const limits: Partial<Record<Rule, Field[]>> = {
  spam: ["burst", "duplicates", "seconds"],
  mentions: ["mentionCount"],
  raid: ["joins", "joinSeconds"],
  young: ["ageHours"],
  nuke: ["changes"],
};
type Editor = Props & { v: Policy; patch: (v: Partial<Policy>) => void; channels: { id: string; name: string }[] };
function NumberField({ ja, v, patch, field }: Editor & { field: Field }) {
  const [j, e, min, max] = fields[field];
  return (
    <label>
      {ja ? j : e}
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
const groups: [string, string, Rule[]][] = [
  ["投稿", "Messages", ["spam", "mentions", "invite", "phishing", "honeypot"]],
  ["参加", "Joins", ["raid", "young", "bots"]],
  ["管理操作", "Admin actions", ["nuke"]],
];
const notes: Record<Rule, [string, string]> = {
  honeypot: [
    "誰も投稿しないはずのチャンネルを置き、そこに投稿したアカウントをスパムとして扱います。",
    "Treats anyone posting in a decoy channel as spam.",
  ],
  spam: ["短時間の連続投稿や、同じ本文の繰り返しを検知します。", "Detects bursts and repeated messages."],
  mentions: [
    "1つの投稿で多くの人に通知する投稿を検知します。@everyone と @here は人数に関係なく対象です。",
    "Detects mass pings, including @everyone and @here.",
  ],
  invite: [
    "Discordの招待リンクを含む投稿を検知します。このサーバーの招待も対象です。",
    "Detects Discord invite links, including this server's.",
  ],
  phishing: [
    "指定したドメインとそのサブドメインへのリンクを検知します。",
    "Detects links to listed domains and their subdomains.",
  ],
  raid: [
    "短時間に大勢が参加したとき、しきい値を超えた後の参加者を対象にします。",
    "Applies to newcomers once a join spike passes the threshold.",
  ],
  young: ["作成されて間もないアカウントの参加を検知します。", "Detects newly created accounts joining."],
  bots: [
    "Botが追加されたときに検知します。許可するBotは「通知・除外」でIDを除外してください。",
    "Detects added bots. Exclude allowed bot IDs in Alerts & exclusions.",
  ],
  nuke: [
    "チャンネル削除やBANなどの管理操作が、同じ人から短時間に続いたときに検知します。",
    "Detects bursts of destructive admin actions by one actor.",
  ],
};
function Rules(props: Editor) {
  const { ja, v, patch } = props;
  const l = ja ? 0 : 1;
  return (
    <div className="sections">
      {groups.map(([gj, ge, rules]) => (
        <section key={ge}>
          <h2 className="section-title">{ja ? gj : ge}</h2>
          <div className="rule-list">
            {rules.map((k) => (
              <div key={k} className="rule-item" data-on={v[k] !== "off" || undefined}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3>{ruleNames[k][l]}</h3>
                    <p>{notes[k][l]}</p>
                  </div>
                  <select
                    className="!w-auto min-w-32 shrink-0"
                    aria-label={ruleNames[k][l]}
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
                        {actions[a][l]}
                      </option>
                    ))}
                  </select>
                </div>
                {v[k] !== "off" && (k === "honeypot" || k === "phishing" || limits[k]) && (
                  <div className="rule-options">
                    {k === "honeypot" && (
                      <>
                        <label>
                          {ja ? "投稿禁止チャンネル" : "Honeypot channel"}
                          <ChannelPicker
                            data={props.data}
                            ja={ja}
                            value={v.trap ?? "new"}
                            change={(trap) => patch({ trap })}
                            extra={["new", ja ? "#投稿禁止 を新規作成" : "Create #投稿禁止"]}
                          />
                        </label>
                        {v.honeypot !== "monitor" && (
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={v.clean}
                              onChange={(e) => patch({ clean: e.target.checked })}
                            />
                            {ja
                              ? "直近" + v.seconds + "秒の同じ人の投稿も最大10件削除"
                              : "Also delete up to 10 previous posts in the last " + v.seconds + "s"}
                          </label>
                        )}
                      </>
                    )}
                    {k === "phishing" && (
                      <ListInput
                        ja={ja}
                        value={v.domains}
                        label={ja ? "ドメイン" : "Domains"}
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
  ja,
}: {
  label: string;
  value: string[];
  change: (a: string[]) => void;
  ja: boolean;
}) {
  return (
    <label>
      {label}
      <textarea
        rows={3}
        defaultValue={value.join("\n")}
        placeholder={ja ? "1行に1件" : "One per line"}
        onChange={(e) => change(e.target.value.split(/[\s,]+/).filter(Boolean))}
      />
    </label>
  );
}
function Settings(props: Editor) {
  const { v, ja, patch, channels, data } = props;
  return (
    <div className="stack">
      <Group title={ja ? "通知と隔離" : "Alerts & isolation"}>
        <label>
          {ja ? "運営への通知先" : "Staff alerts"}
          <small className="text-muted">
            {ja
              ? "検知したときに知らせるチャンネルです。運営だけが見られるチャンネルを選んでください。"
              : "Where detections are reported. Choose a staff-only channel."}
          </small>
          <ChannelPicker
            data={data}
            ja={ja}
            value={v.log ?? ""}
            change={(log) => patch({ log: log || undefined })}
            empty={ja ? "履歴のみ" : "History only"}
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={v.dm} onChange={(e) => patch({ dm: e.target.checked })} />
          {ja ? "対応時に本人へDMを送る" : "DM affected users"}
        </label>
        <NumberField {...props} field="minutes" />
      </Group>
      <Group
        title={ja ? "除外設定" : "Exclusions"}
        description={
          ja
            ? "ここで選んだ人・ロール・チャンネルは、どのルールでも検知されません。"
            : "These are never checked by any rule."
        }
      >
        <div className="grid w-full gap-2">
          <h3 className="font-medium">{ja ? "メンバー・Bot" : "Members & bots"}</h3>
          <MemberList
            id={props.id}
            ja={ja}
            value={v.users}
            label={ja ? "除外するメンバー・Bot" : "Excluded members & bots"}
            change={(users) => patch({ users })}
          />
        </div>
        {(["roles", "channels"] as const).map((k) => (
          <div key={k}>
            <h3 className="mb-2 font-medium">
              {k === "roles" ? (ja ? "ロール" : "Roles") : ja ? "チャンネル" : "Channels"}
            </h3>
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
function Lock({ channels, locked, ja, plan }: Pick<Editor, "channels" | "ja" | "plan"> & { locked: string[] }) {
  const [selected, set] = useState<string[]>([]);
  const [unlock, mode] = useState(!!locked.length);
  const targets = channels.filter((c) => locked.includes(c.id) === unlock);
  return (
    <div className="stack">
      <p>
        {ja
          ? "選択したチャンネルで @everyone の投稿とスレッド作成を制限します。管理者や個別に許可された人は投稿できます。解除時は保存した権限に戻し、後からの変更は上書きしません。"
          : "Restricts @everyone posting and thread creation. Admins and explicit allows remain. Unlock restores saved permissions without overwriting later changes."}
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
            {u ? (ja ? "解除" : "Unlock") + " (" + locked.length + ")" : ja ? "制限" : "Lock"}
          </button>
        ))}
      </div>
      <Checklist items={targets} selected={selected} change={set} />
      <Button
        disabled={!selected.length}
        onClick={() => plan({ action: unlock ? "unlock" : "lock", channels: selected }, "security")}
      >
        {ja ? "変更案を確認" : "Review changes"}
      </Button>
    </div>
  );
}
const outcomeLabels: Record<string, string> = {
  pending: "対応中",
  monitor: "監視のみ",
  protected: "保護対象",
  delete: "投稿削除",
  timeout: "隔離",
  kick: "キック",
  ban: "BAN",
  dm: "DM",
  clean: "直近の投稿削除",
  failed: "失敗",
  log: "通知",
  "already restricted": "制限済み",
};
export function outcomeText(outcome: string, ja: boolean) {
  if (!ja) return outcome;
  return outcome
    .split(", ")
    .map(
      (a) =>
        outcomeLabels[a] ??
        a
          .split(" ")
          .map((t) => outcomeLabels[t] ?? t)
          .join(" "),
    )
    .join("、");
}
function History({
  ja,
  events,
  days,
  change,
  plan,
  channels,
  id,
}: {
  ja: boolean;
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
        <span>{ja ? "最新100件" : "Last 100"}</span>
        <div className="switcher">
          {[7, 30].map((n) => (
            <button key={n} aria-pressed={days === n} onClick={() => change(n)}>
              {n}
              {ja ? "日間" : " days"}
            </button>
          ))}
        </div>
      </div>
      {!events.length && <p>{ja ? "検知はありません。" : "No detections."}</p>}
      <div>
        {events.map((e) => (
          <div key={e.id} className="py-4 border-b border-border">
            <p className="text-muted text-xs">
              {new Date(e.createdAt).toLocaleString()} ·{" "}
              <Link className="link" to={`/dashboard/${id}/members?user=${e.userId}`}>
                {ja ? "メンバーを見る" : "View member"}
              </Link>
              {e.channelId && " · #" + (channels.find((c) => c.id === e.channelId)?.name ?? e.channelId)}
            </p>
            <p className="font-semibold">
              {e.rule
                .split(",")
                .map((r) => ruleNames[r as Rule]?.[ja ? 0 : 1] ?? r)
                .join(" / ")}
            </p>
            <p>{outcomeText(e.outcome, ja)}</p>
            {e.outcome.split(", ").includes("timeout") && (
              <button
                className="link"
                onClick={async () => {
                  if (
                    await ask({
                      title: ja ? "隔離を解除する変更案を作りますか？" : "Prepare timeout removal?",
                      body: ja
                        ? "この検知の後に別の理由で設定されたタイムアウトも一緒に解除されます。"
                        : "Timeouts set later for other reasons are removed too.",
                      action: ja ? "変更案を作る" : "Prepare",
                    })
                  )
                    plan({ user: e.userId, action: "remove_timeout", reason: "Security review " + e.id }, "timeout");
                }}
              >
                {ja ? "隔離解除の変更案" : "Review timeout removal"}
              </button>
            )}
            {e.outcome.split(", ").includes("ban") && (
              <button
                className="link"
                onClick={() => plan({ user: e.userId, action: "unban", reason: "Security review " + e.id }, "timeout")}
              >
                {ja ? "BAN解除の変更案" : "Review unban"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
export default function Security(props: Props) {
  const { ja, data, plan } = props;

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
  if (error)
    return (
      <p role="alert">
        {ja
          ? "設定を取得できません。管理者権限を確認してください。"
          : "Could not load settings. Check administrator permissions."}
      </p>
    );
  if (!info || !v) return <Pending />;
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])].flatMap((c) =>
    c.type === "text" && c.id ? [{ id: c.id, name: c.name }] : [],
  );
  const patch = (delta: Partial<Policy>) => edit((old) => ({ ...old!, ...delta }));
  const editor = { ...props, v, patch, channels };
  const tabs = ja
    ? ["保護ルール", "通知・除外", "検知履歴", "ロックダウン"]
    : ["Rules", "Alerts & exclusions", "History", "Lockdown"];
  const parsed = policy.safeParse(v);
  const dirty = JSON.stringify(v) !== JSON.stringify(info.config);
  const field = parsed.error?.issues[0]?.path[0] as keyof Policy | undefined;
  const fieldName =
    field && (field in ruleNames ? ruleNames[field as Rule] : field in fields ? fields[field as Field] : undefined);
  const problem = parsed.success
    ? undefined
    : (ja ? "入力を確認してください" : "Check input") + (fieldName ? ": " + fieldName[ja ? 0 : 1] : "");
  const warnings = [
    ...(info.intents && !info.intents.messageContent
      ? [
          ja
            ? "Message Content Intent がオフのため、投稿の本文を検査できません。"
            : "Message Content Intent is off, so message text can't be checked.",
        ]
      : []),
    ...(info.intents && !info.intents.members
      ? [
          ja
            ? "Server Members Intent がオフのため、参加を検知できません。"
            : "Server Members Intent is off, so joins can't be detected.",
        ]
      : []),
    ...(info.missing.length
      ? [(ja ? "Botに次の権限がありません: " : "Bot is missing: ") + info.missing.join(", ")]
      : []),
  ];
  return (
    <div className="tabbed">
      <div className="switcher flex-wrap">
        {tabs.map((label, i) => (
          <button key={i} aria-pressed={i === tab} onClick={() => select(i)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 2 ? (
        <History {...{ ja, days, change, plan, channels }} id={props.id} events={info.events} />
      ) : tab === 3 ? (
        <Lock {...{ ja, channels, plan }} locked={info.locked} />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(220px,32%)]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (parsed.success) plan({ action: "configure", config: parsed.data, previous: info.config }, "security");
            }}
          >
            {tab === 0 ? <Rules {...editor} /> : <Settings {...editor} />}
            <SaveBar ja={ja} dirty={dirty} error={problem} discard={() => edit(info.config)} />
          </form>
          <aside className="rule-summary space-y-4 text-muted lg:sticky lg:top-8 self-start">
            <div>
              <h2 className="text-text">{ja ? "有効なルール" : "Active rules"}</h2>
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
                <dt className="text-text font-medium">{ja ? "監視のみ" : "Monitor"}</dt>
                <dd>
                  {ja
                    ? "検知を記録して通知先に知らせます。投稿の削除や制限はしません。"
                    : "Records and alerts without deleting or restricting."}
                </dd>
              </div>
              <div>
                <dt className="text-text font-medium">{ja ? "投稿を削除・一時隔離" : "Delete / Timeout"}</dt>
                <dd>
                  {ja
                    ? "対象の投稿を削除します。一時隔離はタイムアウトを使います。"
                    : "Deletes the message. Timeout isolates the member."}
                </dd>
              </div>
            </dl>
            <details>
              <summary className="cursor-pointer text-text">
                {ja ? "管理者ロール" : "Administrator roles"} ({info.admins.length})
              </summary>
              <p className="mt-2">{info.admins.join(", ") || "—"}</p>
              <p className="mt-2 text-xs">
                {ja ? "管理者はどのルールでも検知されません。" : "Administrators are never checked."}
              </p>
            </details>
          </aside>
        </div>
      )}
    </div>
  );
}
