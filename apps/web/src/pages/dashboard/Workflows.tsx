import { actionsFor, type Automation as Config, type Rule } from "../../../../../packages/core/src/automation/schema";
import { Button } from "../../components/ui";
import { BotMessage, D, DButton, Embed, Buttons } from "../../components/discord";
import { Channel, Toggle, type Props } from "./Fields";
export type Editor = Pick<Props, "data" | "ja"> & { c: Config; patch: (delta: Partial<Config>) => void };
type Reply = Config["commands"][number]["reply"];
const sample = (): Reply => ({ body: "{user}" });
function Response({ value, change, c, ja }: { value: Reply; change: (v: Reply) => void; c: Config; ja: boolean }) {
  const link = value.link;
  return (
    <div className="stack">
      <label>
        {ja ? "見出し" : "Title"}
        <input
          maxLength={150}
          value={value.title ?? ""}
          onChange={(e) => change({ ...value, title: e.target.value || undefined })}
        />
      </label>
      <label>
        {ja ? "本文" : "Body"}
        <textarea
          required
          rows={4}
          maxLength={1700}
          value={value.body}
          onChange={(e) => change({ ...value, body: e.target.value })}
        />
      </label>
      <small>{"{user} · {server} · {count} · {arg} · {ticket}"}</small>
      <label>
        <input
          type="checkbox"
          checked={!!link}
          onChange={(e) =>
            change({ ...value, link: e.target.checked ? { label: ja ? "開く" : "Open", url: "" } : undefined })
          }
        />
        {ja ? "リンクボタン" : "Link button"}
      </label>
      {link && (
        <>
          <label>
            {ja ? "ボタン名" : "Label"}
            <input
              required
              maxLength={80}
              value={link.label}
              onChange={(e) => change({ ...value, link: { ...link, label: e.target.value } })}
            />
          </label>
          <label>
            URL
            <input
              required
              type="url"
              pattern="https://.+"
              value={link.url}
              onChange={(e) => change({ ...value, link: { ...link, url: e.target.value } })}
            />
          </label>
        </>
      )}
      <div className="rounded-lg p-4" style={{ background: D.bg }}>
        <BotMessage time={ja ? "プレビュー" : "Preview"}>
          <Embed color={c.profile.color} title={value.title} description={value.body} />
          {link && (
            <Buttons>
              <DButton>{link.label}</DButton>
            </Buttons>
          )}
        </BotMessage>
      </div>
    </div>
  );
}
function Role({
  data,
  ja,
  value,
  change,
  required = false,
}: Pick<Props, "data" | "ja"> & { value?: string; change: (s: string) => void; required?: boolean }) {
  return (
    <label>
      {ja ? "ロール" : "Role"}
      <select required={required} value={value ?? ""} onChange={(e) => change(e.target.value)}>
        <option value="">—</option>
        {data.roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Command({ data, ja, c, patch }: Editor) {
  return (
    <>
      <Toggle
        title={ja ? "カスタムコマンドを使う" : "Use custom commands"}
        description={
          ja
            ? "/rules のようなスラッシュコマンドを作り、決まった返信をさせます。"
            : "Create slash commands such as /rules that send a fixed reply."
        }
        checked={c.commandsOn}
        change={(commandsOn) => patch({ commandsOn })}
      />
      {c.commands.map((cmd, i) => {
        const change = (d: Partial<typeof cmd>) =>
          patch({ commands: c.commands.map((x, j) => (i === j ? { ...x, ...d } : x)) });
        return (
          <div className="split item-card" key={i}>
            <div className="stack">
              <label>
                {ja ? "コマンド名" : "Command"}
                <input
                  required
                  pattern="(?:[a-z0-9_]|-){1,32}"
                  placeholder="help"
                  value={cmd.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              <label>
                {ja ? "説明" : "Description"}
                <input
                  required
                  maxLength={100}
                  value={cmd.description}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={cmd.argument}
                  onChange={(e) => change({ argument: e.target.checked })}
                />
                {ja ? "テキスト引数を必須にする" : "Require text argument"} · {"{arg}"}
              </label>
              <Role {...{ data, ja }} value={cmd.role} change={(role) => change({ role: role || undefined })} />
              <label>
                {ja ? "実行チャンネル" : "Run in"}
                <Channel
                  {...{ data, ja }}
                  optional
                  value={cmd.channel ?? ""}
                  change={(channel) => change({ channel: channel || undefined })}
                />
              </label>
              <label>
                {ja ? "クールダウン（秒）" : "Cooldown (seconds)"}
                <input
                  type="number"
                  required
                  min={0}
                  max={86400}
                  value={cmd.cooldown}
                  onChange={(e) => change({ cooldown: Number(e.target.value) })}
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                onClick={() => patch({ commands: c.commands.filter((x) => x !== cmd) })}
              >
                {ja ? "削除" : "Remove"}
              </Button>
            </div>
            <Response {...{ c, ja }} value={cmd.reply} change={(reply) => change({ reply })} />
          </div>
        );
      })}
      <Button
        type="button"
        variant="secondary"
        disabled={c.commands.length >= 25}
        onClick={() =>
          patch({
            commands: [...c.commands, { name: "", description: "", argument: false, cooldown: 10, reply: sample() }],
          })
        }
      >
        {ja ? "コマンドを追加" : "Add command"}
      </Button>
    </>
  );
}
const triggers = {
  join: { type: "join", hours: 0 },
  role: { type: "role", role: "" },
  keyword: { type: "keyword", keyword: "", channel: "" },
  ticket: { type: "ticket", minutes: 30 },
  weekly: { type: "weekly", weekday: 5, time: "18:00" },
} as const;
function action(type: Rule["action"]["type"], previous?: Rule["action"]): Rule["action"] {
  const reply = previous && "reply" in previous ? previous.reply : sample();
  if (type === "post") return { type, channel: previous?.type === "post" ? previous.channel : "", reply };
  return type === "review" ? { type } : { type, reply };
}
function Workflow({
  data,
  ja,
  c,
  r,
  set,
  remove,
}: Editor & { r: Rule; set: (delta: Partial<Rule>) => void; remove: () => void }) {
  const t = r.trigger,
    a = r.action;
  const labels = {
    join: "参加",
    role: "ロール付与",
    keyword: "キーワード",
    ticket: "未返信チケット",
    weekly: "毎週",
    dm: "DM",
    reply: "返信",
    post: "チャンネルに投稿",
    review: "手動審査",
  };
  return (
    <div className="split item-card">
      <div className="stack">
        <label>
          {ja ? "ルール名" : "Name"}
          <input required maxLength={60} value={r.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={r.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          {ja ? "このルールを有効にする" : "Active"}
        </label>
        <label>
          {ja ? "きっかけ" : "Trigger"}
          <select
            value={t.type}
            onChange={(e) => {
              const trigger = triggers[e.target.value as keyof typeof triggers];
              set({ trigger, action: action(actionsFor(trigger.type)[0]!, a) });
            }}
          >
            {Object.values(triggers).map((x) => (
              <option key={x.type} value={x.type}>
                {ja ? labels[x.type] : x.type}
              </option>
            ))}
          </select>
        </label>
        <Conditions {...{ t, data, ja, set }} />
        <Button variant="ghost" type="button" onClick={remove}>
          {ja ? "削除" : "Remove"}
        </Button>
      </div>
      <div className="stack">
        <label>
          {ja ? "実行内容" : "Action"}
          <select value={a.type} onChange={(e) => set({ action: action(e.target.value as typeof a.type, a) })}>
            {actionsFor(t.type).map((k) => (
              <option key={k} value={k}>
                {ja ? labels[k] : k}
              </option>
            ))}
          </select>
        </label>
        {a.type === "post" && (
          <label>
            {ja ? "通知先" : "Destination"}
            <Channel {...{ data, ja }} value={a.channel} change={(channel) => set({ action: { ...a, channel } })} />
          </label>
        )}
        {a.type === "review" ? (
          <p>
            {ja
              ? "参加認証で同意後に審査待ちになります。"
              : "Requires verification. Requests queue after accepting the rules."}
          </p>
        ) : (
          <Response {...{ c, ja }} value={a.reply} change={(reply) => set({ action: { ...a, reply } })} />
        )}
      </div>
    </div>
  );
}
function Conditions({
  t,
  data,
  ja,
  set,
}: Pick<Editor, "data" | "ja"> & { t: Rule["trigger"]; set: (d: Partial<Rule>) => void }) {
  return (
    <>
      {t.type === "role" && (
        <Role {...{ data, ja }} required value={t.role} change={(role) => set({ trigger: { ...t, role } })} />
      )}
      {t.type === "join" && (
        <label>
          {ja ? "アカウント作成後の時間上限（0は全員）" : "Account age under hours (0 = all)"}
          <input
            type="number"
            required
            min={0}
            max={8760}
            value={t.hours}
            onChange={(e) => set({ trigger: { ...t, hours: Number(e.target.value) } })}
          />
        </label>
      )}
      {t.type === "keyword" && (
        <>
          <label>
            {ja ? "投稿先" : "Listen in"}
            <Channel {...{ data, ja }} value={t.channel} change={(channel) => set({ trigger: { ...t, channel } })} />
          </label>
          <label>
            {ja ? "含まれる文字列" : "Contains"}
            <input
              required
              maxLength={100}
              value={t.keyword}
              onChange={(e) => set({ trigger: { ...t, keyword: e.target.value } })}
            />
          </label>
        </>
      )}
      {t.type === "ticket" && (
        <label>
          {ja ? "未返信時間（分）" : "Unanswered minutes"}
          <input
            type="number"
            required
            min={1}
            max={10080}
            value={t.minutes}
            onChange={(e) => set({ trigger: { ...t, minutes: Number(e.target.value) } })}
          />
        </label>
      )}
      {t.type === "weekly" && (
        <>
          <label>
            {ja ? "曜日" : "Day"}
            <select value={t.weekday} onChange={(e) => set({ trigger: { ...t, weekday: Number(e.target.value) } })}>
              {(ja ? Array.from("日月火水木金土") : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]).map((d, i) => (
                <option key={i} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label>
            JST
            <input
              type="time"
              required
              value={t.time}
              onChange={(e) => set({ trigger: { ...t, time: e.target.value } })}
            />
          </label>
        </>
      )}
    </>
  );
}
export function Workflows(editor: Editor) {
  const { ja, c, patch } = editor;
  return (
    <>
      <Toggle
        title={ja ? "ルールを使う" : "Use rules"}
        description={
          ja
            ? "「参加したらDMを送る」「キーワードに返信する」「毎週決まった時刻に投稿する」のように、きっかけと動作を組み合わせて自動化します。"
            : "Combine a trigger and an action, such as DM on join, reply to a keyword, or post every week."
        }
        checked={c.workflowsOn}
        change={(workflowsOn) => patch({ workflowsOn })}
      />
      {c.rules.map((r, i) => (
        <Workflow
          key={i}
          {...editor}
          r={r}
          set={(d) => patch({ rules: c.rules.map((x) => (x === r ? { ...x, ...d } : x)) })}
          remove={() => patch({ rules: c.rules.filter((x) => x !== r) })}
        />
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={c.rules.length >= 25}
        onClick={() =>
          patch({ rules: [...c.rules, { name: "", enabled: true, trigger: triggers.join, action: action("dm") }] })
        }
      >
        {ja ? "ルールを追加" : "Add rule"}
      </Button>
    </>
  );
}
