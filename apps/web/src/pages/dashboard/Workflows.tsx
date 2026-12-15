import { weekdays, type Key, type T } from "../../i18n";
import { actionsFor, type Automation as Config, type Rule } from "../../../../../packages/core/src/automation/schema";
import { Button } from "../../components/ui";
import { BotMessage, D, DButton, Embed, Buttons } from "../../components/discord";
import { Channel, Toggle, type Props } from "./Fields";
export type Editor = Pick<Props, "data" | "t"> & { c: Config; patch: (delta: Partial<Config>) => void };
type Reply = Config["commands"][number]["reply"];
const sample = (): Reply => ({ body: "{user}" });
function Response({ value, change, c, t }: { value: Reply; change: (v: Reply) => void; c: Config; t: T }) {
  const link = value.link;
  return (
    <div className="stack">
      <label>
        {t("Title")}
        <input
          maxLength={150}
          value={value.title ?? ""}
          onChange={(e) => change({ ...value, title: e.target.value || undefined })}
        />
      </label>
      <label>
        {t("Body")}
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
          onChange={(e) => change({ ...value, link: e.target.checked ? { label: t("Open"), url: "" } : undefined })}
        />
        {t("Link button")}
      </label>
      {link && (
        <>
          <label>
            {t("Button label")}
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
        <BotMessage time={t("Preview")}>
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
  t,
  value,
  change,
  required = false,
}: Pick<Props, "data" | "t"> & { value?: string; change: (s: string) => void; required?: boolean }) {
  return (
    <label>
      {t("Role")}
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
export function Command({ data, t, c, patch }: Editor) {
  return (
    <>
      <Toggle
        title={t("Use custom commands")}
        description={t("Create slash commands such as /rules that send a fixed reply.")}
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
                {t("Command")}
                <input
                  required
                  pattern="(?:[a-z0-9_]|-){1,32}"
                  placeholder="help"
                  value={cmd.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              <label>
                {t("Description")}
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
                {t("Require text argument")} · {"{arg}"}
              </label>
              <Role {...{ data, t }} value={cmd.role} change={(role) => change({ role: role || undefined })} />
              <label>
                {t("Run in")}
                <Channel
                  {...{ data, t }}
                  optional
                  value={cmd.channel ?? ""}
                  change={(channel) => change({ channel: channel || undefined })}
                />
              </label>
              <label>
                {t("Cooldown (seconds)")}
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
                {t("Remove")}
              </Button>
            </div>
            <Response {...{ c, t }} value={cmd.reply} change={(reply) => change({ reply })} />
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
        {t("Add command")}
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
const labels: Record<Rule["trigger"]["type"] | Rule["action"]["type"], Key> = {
  join: "Member joins",
  role: "Role given",
  keyword: "Keyword",
  ticket: "Unanswered ticket",
  weekly: "Weekly",
  dm: "DM",
  reply: "Reply",
  post: "Post in a channel",
  review: "Manual review",
};
function Workflow({
  data,
  t,
  c,
  r,
  set,
  remove,
}: Editor & { r: Rule; set: (delta: Partial<Rule>) => void; remove: () => void }) {
  const on = r.trigger,
    a = r.action;
  return (
    <div className="split item-card">
      <div className="stack">
        <label>
          {t("Rule name")}
          <input required maxLength={60} value={r.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={r.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          {t("Active")}
        </label>
        <label>
          {t("Trigger")}
          <select
            value={on.type}
            onChange={(e) => {
              const trigger = triggers[e.target.value as keyof typeof triggers];
              set({ trigger, action: action(actionsFor(trigger.type)[0]!, a) });
            }}
          >
            {Object.values(triggers).map((x) => (
              <option key={x.type} value={x.type}>
                {t(labels[x.type])}
              </option>
            ))}
          </select>
        </label>
        <Conditions on={on} {...{ data, t, set }} />
        <Button variant="ghost" type="button" onClick={remove}>
          {t("Remove")}
        </Button>
      </div>
      <div className="stack">
        <label>
          {t("Action")}
          <select value={a.type} onChange={(e) => set({ action: action(e.target.value as typeof a.type, a) })}>
            {actionsFor(on.type).map((k) => (
              <option key={k} value={k}>
                {t(labels[k])}
              </option>
            ))}
          </select>
        </label>
        {a.type === "post" && (
          <label>
            {t("Destination")}
            <Channel {...{ data, t }} value={a.channel} change={(channel) => set({ action: { ...a, channel } })} />
          </label>
        )}
        {a.type === "review" ? (
          <p>{t("Requires verification. Requests queue after accepting the rules.")}</p>
        ) : (
          <Response {...{ c, t }} value={a.reply} change={(reply) => set({ action: { ...a, reply } })} />
        )}
      </div>
    </div>
  );
}
function Conditions({
  on,
  data,
  t,
  set,
}: Pick<Editor, "data" | "t"> & { on: Rule["trigger"]; set: (d: Partial<Rule>) => void }) {
  return (
    <>
      {on.type === "role" && (
        <Role {...{ data, t }} required value={on.role} change={(role) => set({ trigger: { ...on, role } })} />
      )}
      {on.type === "join" && (
        <label>
          {t("Account age under hours (0 = all)")}
          <input
            type="number"
            required
            min={0}
            max={8760}
            value={on.hours}
            onChange={(e) => set({ trigger: { ...on, hours: Number(e.target.value) } })}
          />
        </label>
      )}
      {on.type === "keyword" && (
        <>
          <label>
            {t("Listen in")}
            <Channel {...{ data, t }} value={on.channel} change={(channel) => set({ trigger: { ...on, channel } })} />
          </label>
          <label>
            {t("Contains")}
            <input
              required
              maxLength={100}
              value={on.keyword}
              onChange={(e) => set({ trigger: { ...on, keyword: e.target.value } })}
            />
          </label>
        </>
      )}
      {on.type === "ticket" && (
        <label>
          {t("Unanswered minutes")}
          <input
            type="number"
            required
            min={1}
            max={10080}
            value={on.minutes}
            onChange={(e) => set({ trigger: { ...on, minutes: Number(e.target.value) } })}
          />
        </label>
      )}
      {on.type === "weekly" && (
        <>
          <label>
            {t("Day")}
            <select value={on.weekday} onChange={(e) => set({ trigger: { ...on, weekday: Number(e.target.value) } })}>
              {weekdays(t.lang).map((d, i) => (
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
              value={on.time}
              onChange={(e) => set({ trigger: { ...on, time: e.target.value } })}
            />
          </label>
        </>
      )}
    </>
  );
}
export function Workflows(editor: Editor) {
  const { t, c, patch } = editor;
  return (
    <>
      <Toggle
        title={t("Use rules")}
        description={t("Combine a trigger and an action, such as DM on join, reply to a keyword, or post every week.")}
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
        {t("Add rule")}
      </Button>
    </>
  );
}
