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
const titles: Record<Category, [string, string]> = {
  message: ["メッセージ", "Messages"],
  member: ["メンバー", "Members"],
  voice: ["ボイス", "Voice"],
  role: ["ロール", "Roles"],
  channel: ["チャンネル", "Channels"],
  moderation: ["モデレーション", "Moderation"],
  security: ["セキュリティ", "Security"],
  server: ["サーバー", "Server"],
};
const events: Record<string, string> = {
  delete: "削除",
  create: "作成",
  edit: "編集",
  join: "参加",
  leave: "退出",
  nickname: "ニックネーム変更",
  timeout: "タイムアウト",
  remove_timeout: "タイムアウト解除",
  grant: "付与",
  revoke: "取り消し",
  move: "移動",
  mute: "ミュート",
  unmute: "ミュート解除",
  permissions: "権限変更",
  update: "設定変更",
  bot_add: "Bot追加",
  webhook_create: "Webhook作成",
  kick: "キック",
  ban: "BAN",
  unban: "BAN解除",
  warn: "警告",
};
function Timeline({
  ja,
  rows,
  id,
  category,
  filter,
}: Props & { rows: Activity["rows"]; category: string; filter: (c: string) => void }) {
  return (
    <div className="stack">
      <div className="flex gap-4 items-center">
        <select
          aria-label={ja ? "種類" : "Category"}
          className="!w-auto"
          value={category}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">{ja ? "すべて" : "All events"}</option>
          {categories.map((k) => (
            <option value={k} key={k}>
              {titles[k][ja ? 0 : 1]}
            </option>
          ))}
        </select>
        <small className="text-muted">{ja ? "最新100件" : "Latest 100"}</small>
      </div>
      {!rows.length && (
        <p className="empty panel">
          {ja
            ? "まだ記録はありません。「記録設定」で記録するイベントと送信先を選ぶと、ここに表示されます。"
            : "No events yet. Choose what to record in Settings."}
        </p>
      )}
      <div>
        {rows.map((r) => (
          <div className="border-b border-border py-4 space-y-1" key={r.id}>
            <div className="flex justify-between flex-wrap gap-2">
              <strong>
                {titles[r.category as Category]?.[ja ? 0 : 1]} · {ja ? (events[r.event] ?? r.event) : r.event}
              </strong>
              <time className="text-muted text-xs">{new Date(r.createdAt).toLocaleString()}</time>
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

function LogSettings({ ja, data, v, patch, id }: Editor) {
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])].filter(
    (c) => c.id && c.type === "text",
  );
  return (
    <>
      <Group
        title={ja ? "記録するイベント" : "Events to record"}
        description={
          ja
            ? "通知先は @everyone の閲覧を拒否した非公開チャンネルにしてください。保存日数は新しい記録に適用されます。Discordに転送済みの投稿は残ります。"
            : "Destinations must deny View Channel to @everyone. Retention applies to new entries. Forwarded Discord messages are kept separately."
        }
      >
        <div className="log-events">
          {categories.map((category) => {
            const title = titles[category][ja ? 0 : 1];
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
                      {ja ? "非公開の通知先" : "Private destination"}
                      <select
                        value={row.channel ?? ""}
                        onChange={(e) => update({ channel: e.target.value || undefined })}
                      >
                        <option value="">{ja ? "ダッシュボードのみ" : "Dashboard only"}</option>
                        {channels.map((c) => (
                          <option key={c.id} value={c.id}>
                            # {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {ja ? "保存日数" : "Retention in days"}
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
                          {ja ? "Embedタイトル" : "Embed title"}
                          <input
                            required
                            maxLength={100}
                            value={row.title}
                            onChange={(e) => update({ title: e.target.value })}
                          />
                        </label>
                        <label>
                          {ja ? "Embedの色" : "Embed color"}{" "}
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
                        {ja
                          ? "取得できた本文も保存・転送する（編集前後・削除）"
                          : "Store and forward available text for edits and deletions"}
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
        title={ja ? "記録しない対象" : "Not recorded"}
        description={
          ja
            ? "ここで選んだメンバー・ロール・チャンネルの出来事は記録しません。"
            : "Events from these members, roles and channels are not recorded."
        }
      >
        <div className="grid w-full gap-2">
          <h3 className="font-medium">{ja ? "メンバー" : "Members"}</h3>
          <MemberList
            id={id}
            ja={ja}
            value={v.excludeUsers}
            label={ja ? "記録しないメンバー" : "Members not recorded"}
            change={(excludeUsers) => patch({ excludeUsers })}
          />
        </div>
        <div className="grid w-full gap-2">
          <h3 className="font-medium">{ja ? "ロール" : "Roles"}</h3>
          <Checklist
            items={data.roles.flatMap((r) => (r.id && r.id !== id ? [{ id: r.id, name: r.name }] : []))}
            selected={v.excludeRoles}
            change={(excludeRoles) => patch({ excludeRoles })}
          />
        </div>
        <div className="grid w-full gap-2">
          <h3 className="font-medium">{ja ? "チャンネル" : "Channels"}</h3>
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
function Points({ ja, v, patch }: Editor) {
  return (
    <Group
      title={ja ? "警告の有効期限と累積点数" : "Warnings & points"}
      description={
        ja
          ? "「メンバー」から警告を記録したとき、新たに超えた基準を適用します。BANはスタッフ審査のみです。"
          : "New warnings under Members trigger crossed thresholds. Bans require staff review."
      }
    >
      <label>
        {ja ? "標準の有効日数（0で無期限）" : "Default validity in days (0 for no expiry)"}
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
        {ja ? "累積点数による対応を有効にする" : "Enable point thresholds"}
      </label>
      {v.thresholds.map((t, i) => {
        const update = (delta: Partial<typeof t>) =>
          patch({ thresholds: v.thresholds.map((x, j) => (i === j ? { ...x, ...delta } : x)) });
        return (
          <div key={i} className="threshold grid gap-3 items-end grid-cols-2 sm:grid-cols-[1fr_2fr_1fr_auto]">
            <label>
              {ja ? "点数" : "Points"}
              <input
                required
                type="number"
                min={1}
                max={10000}
                value={t.points || ""}
                onChange={(e) => update({ points: Number(e.target.value) })}
              />
            </label>
            <label>
              {ja ? "対応" : "Response"}
              <select value={t.action} onChange={(e) => update({ action: e.target.value as typeof t.action })}>
                <option value="dm">{ja ? "DMで警告" : "Warn via DM"}</option>
                <option value="timeout">{ja ? "タイムアウト" : "Timeout"}</option>
                <option value="review">{ja ? "BAN審査" : "Ban review"}</option>
              </select>
            </label>
            {t.action === "timeout" ? (
              <label>
                {ja ? "分" : "Minutes"}
                <input
                  required
                  type="number"
                  min={1}
                  max={40320}
                  value={t.minutes || ""}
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
              {ja ? "削除" : "Remove"}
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
              { points: Math.max(0, ...v.thresholds.map((t) => t.points)) + 1, action: "dm", minutes: 10 },
            ],
          })
        }
      >
        {ja ? "基準を追加" : "Add threshold"}
      </Button>
    </Group>
  );
}
export default function Staff(props: Props & { section: string }) {
  const { section, ja, id, plan } = props;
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
  const tabs = logs
    ? ja
      ? ["イベント", "記録設定"]
      : ["Events", "Settings"]
    : ja
      ? ["対応・AutoMod", "違反点数"]
      : ["Actions & AutoMod", "Points"];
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
        <p role="alert">
          {ja ? "取得できません。管理者権限を確認してください。" : "Unable to load. Check administrator access."}
        </p>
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
              <h2>{ja ? "BAN審査対象" : "Ban review"}</h2>
              {info.reviews.map((r) => (
                <Link
                  className="line justify-between flex-wrap"
                  key={r.id}
                  to={"/dashboard/" + id + "/members?user=" + r.user}
                >
                  <span>{r.user}</span>
                  <small>{new Date(r.at).toLocaleString()}</small>
                </Link>
              ))}
            </div>
          )}
          {logs ? <LogSettings {...editor} /> : <Points {...editor} />}
          <SaveBar
            ja={ja}
            dirty={JSON.stringify(v) !== JSON.stringify(info.config)}
            error={
              result.success
                ? undefined
                : ja
                  ? "ID、数値、基準の重複を確認してください"
                  : "Check IDs, values and duplicate thresholds"
            }
            discard={() => edit(info.config)}
          />
        </form>
      )}
    </div>
  );
}
