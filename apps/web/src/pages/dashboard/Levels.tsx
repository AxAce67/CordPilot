import { Plus } from "lucide-react";
import { useState } from "react";
import type { LevelSettings } from "../../../../../packages/core/src/levels/schema";
import { stableStringify } from "../../../../../packages/core/src/util";
import type { LevelData } from "../../api";
import { Button } from "../../components/ui";
import { Channel, Checklist, Group, SaveBar, Toggle, type Props } from "./Fields";
import { Pending } from "./Pending";
import { useGuildReads, useRead } from "./reads";

type Edit = Props & { draft: LevelSettings; edit: (value: Partial<LevelSettings>) => void };
const MAX_REWARDS = 25;

function Earning({ data, t, draft, edit }: Edit) {
  const number = (key: "messageXp" | "voiceXp") => ({
    type: "number",
    min: 0,
    max: 100,
    required: true,
    value: draft[key],
    onChange: (e: { target: HTMLInputElement }) => edit({ [key]: Number(e.target.value) }),
  });
  return (
    <Group title={t("How members level up")}>
      <div className="grid w-full gap-4 sm:grid-cols-2">
        <label>
          {t("XP per message (at most once a minute)")}
          <input {...number("messageXp")} />
        </label>
        <label>
          {t("XP per minute in voice (with someone else)")}
          <input {...number("voiceXp")} />
        </label>
        <label>
          {t("Level-up message")}
          <select
            value={draft.notice}
            onChange={(e) => edit({ notice: e.target.value as LevelSettings["notice"], channel: undefined })}
          >
            <option value="here">{t("Where they are talking")}</option>
            <option value="channel">{t("In one channel")}</option>
            <option value="off">{t("Off")}</option>
          </select>
        </label>
        {draft.notice === "channel" && (
          <label>
            {t("Channel")}
            <Channel
              data={data}
              t={t}
              value={draft.channel ?? ""}
              change={(channel) => edit({ channel: channel || undefined })}
              announcement
            />
          </label>
        )}
      </div>
    </Group>
  );
}

function Rewards({ data, t, draft, edit }: Edit) {
  const { rewards } = draft;
  const roles = data.roles.filter((r) => data.assignable.includes(r.id!) || rewards.some((x) => x.role === r.id));
  const change = (n: number, value: Partial<(typeof rewards)[number]>) =>
    edit({ rewards: rewards.map((r, i) => (i === n ? { ...r, ...value } : r)) });
  return (
    <Group
      title={t("Role rewards")}
      description={t("Roles with moderation permissions or above the bot's role can't be used.")}
    >
      {rewards.map((reward, n) => (
        <div key={n} className="grid w-full grid-cols-[1fr_2fr_auto] items-end gap-3">
          <label>
            {t("Level")}
            <input
              type="number"
              min={1}
              max={500}
              required
              value={reward.level || ""}
              onChange={(e) => change(n, { level: Number(e.target.value) })}
            />
          </label>
          <label>
            {t("Role")}
            <select required value={reward.role} onChange={(e) => change(n, { role: e.target.value })}>
              <option value="">{t("Choose a role")}</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="button" variant="ghost" onClick={() => edit({ rewards: rewards.filter((_, i) => i !== n) })}>
            {t("Remove")}
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={rewards.length >= MAX_REWARDS}
        onClick={() =>
          edit({ rewards: [...rewards, { level: Math.max(0, ...rewards.map((r) => r.level)) + 5, role: "" }] })
        }
      >
        <Plus size={15} />
        {t("Add a reward")}
      </Button>
      {rewards.length > 1 && (
        <label className="check">
          <input type="checkbox" checked={draft.keepRoles} onChange={(e) => edit({ keepRoles: e.target.checked })} />
          {t("Keep the roles of lower levels")}
        </label>
      )}
    </Group>
  );
}

function Exclusions({ data, t, draft, edit }: Edit) {
  const named = (items: { id?: string; name: string }[]) => items.flatMap((x) => (x.id ? [{ ...x, id: x.id }] : []));
  const channels = [
    ...data.categories.map((c) => ({ id: c.id, name: t("{name} (whole category)", { name: c.name }) })),
    ...[...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])].map((c) => ({
      id: c.id,
      name: "# " + c.name,
    })),
  ];
  return (
    <Group title={t("No XP")} description={t("Messages and voice here, and members with these roles, earn nothing.")}>
      <details className="w-full">
        <summary className="cursor-pointer">
          {t("Channels")} ({draft.excludeChannels.length})
        </summary>
        <Checklist
          items={named(channels)}
          selected={draft.excludeChannels}
          change={(excludeChannels) => edit({ excludeChannels })}
        />
      </details>
      <details className="w-full">
        <summary className="cursor-pointer">
          {t("Roles")} ({draft.excludeRoles.length})
        </summary>
        <Checklist
          items={named(data.roles.filter((r) => r.name !== "@everyone"))}
          selected={draft.excludeRoles}
          change={(excludeRoles) => edit({ excludeRoles })}
        />
      </details>
    </Group>
  );
}

function Settings({ config, ...props }: Props & { config: LevelSettings }) {
  const { t, plan } = props;
  const [draft, set] = useState(config);
  const edit = (value: Partial<LevelSettings>) => set({ ...draft, ...value });
  const dirty = stableStringify(draft) !== stableStringify(config);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        plan({ config: draft, previous: config }, "levels");
      }}
    >
      <div className="stack">
        <Group title={t("Levels")}>
          <Toggle
            title={t("Let members earn levels")}
            description={t("Saves each member's name and XP, never what they write. Adds /rank and /leaderboard.")}
            checked={draft.on}
            change={(on) => edit({ on })}
          />
        </Group>
        {draft.on && (
          <>
            <Earning {...props} draft={draft} edit={edit} />
            <Rewards {...props} draft={draft} edit={edit} />
            <Exclusions {...props} draft={draft} edit={edit} />
          </>
        )}
      </div>
      <SaveBar t={t} dirty={dirty} discard={() => set(config)} />
    </form>
  );
}

function Ranking({ levels, t, plan }: Pick<Props, "t" | "plan"> & { levels: LevelData }) {
  const [editing, edit] = useState<{ user: string; level: string }>();
  return (
    <section>
      <div className="section-title">
        <h2>{t("Leaderboard")}</h2>
        <span className="text-[13px] text-muted">{t("Members: {count}", { count: levels.total })}</span>
      </div>
      {levels.members.length ? (
        <ol className="panel divide-y divide-border px-5">
          {levels.members.map((m, n) => (
            <li key={m.user} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
              <span className="w-6 text-right tabular-nums text-muted">{n + 1}</span>
              <span className="min-w-0 flex-1 truncate">{m.name}</span>
              {editing?.user === m.user ? (
                <form
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    plan({ user: m.user, level: Number(editing.level) }, "levels");
                  }}
                >
                  <input
                    className="w-24"
                    type="number"
                    min={0}
                    max={500}
                    required
                    autoFocus
                    aria-label={t("Level")}
                    value={editing.level}
                    onChange={(e) => edit({ user: m.user, level: e.target.value })}
                  />
                  <Button variant="secondary">{t("Review changes")}</Button>
                  <Button type="button" variant="ghost" onClick={() => edit(undefined)}>
                    {t("Cancel")}
                  </Button>
                </form>
              ) : (
                <>
                  <span className="tabular-nums">{t("Level {level}", { level: m.level })}</span>
                  <span className="w-24 text-right tabular-nums text-muted">{m.xp.toLocaleString(t.lang)} XP</span>
                  <Button type="button" variant="ghost" onClick={() => edit({ user: m.user, level: String(m.level) })}>
                    {t("Change")}
                  </Button>
                </>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">{t("Nobody has earned XP yet.")}</p>
      )}
      {levels.total > 0 && (
        <div className="mt-4">
          <Button type="button" variant="ghost" onClick={() => plan({ reset: true }, "levels")}>
            {t("Delete all levels")}
          </Button>
        </div>
      )}
    </section>
  );
}

export function Levels(props: Props) {
  const { t } = props;
  const { data, error } = useRead(useGuildReads().levels, undefined);
  if (error) return <p role="alert">{t("Could not load this. Please try again later.")}</p>;
  if (!data) return <Pending />;
  return (
    <div className="sections">
      <Settings {...props} config={data.config} />
      {(data.config.on || data.total > 0) && <Ranking levels={data} t={t} plan={props.plan} />}
    </div>
  );
}
