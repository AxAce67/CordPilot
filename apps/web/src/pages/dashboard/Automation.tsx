import { lookup, type Key } from "../../i18n";
import { useGuildReads, useRead } from "./reads";
import { Pending } from "./Pending";
import { useState } from "react";
import { automation, type Automation as Config } from "../../../../../packages/core/src/automation/schema";
import { stableStringify } from "../../../../../packages/core/src/util";
import { Group, SaveBar, type Props } from "./Fields";
import { Backups } from "./Backups";
import { Workflows, Command, type Editor } from "./Workflows";
import { Voice, Profile } from "./BotSettings";
function Schedule({ c, t, patch }: Editor) {
  return (
    <Group
      title={t("Scheduled backups")}
      description={t("Oldest snapshots, including manual ones, expire on the next save.")}
    >
      <div className="grid w-full gap-4 sm:grid-cols-2">
        <label>
          {t("Frequency")}
          <select value={c.schedule} onChange={(e) => patch({ schedule: e.target.value as Config["schedule"] })}>
            <option value="off">{t("Off")}</option>
            <option value="daily">{t("Daily")}</option>
            <option value="weekly">{t("Weekly")}</option>
          </select>
        </label>
        <label>
          {t("Copies to retain")}
          <input
            type="number"
            min={1}
            max={30}
            required
            value={c.keep}
            onChange={(e) => patch({ keep: Number(e.target.value) })}
          />
        </label>
      </div>
    </Group>
  );
}
const TABS = ["Rules", "Commands", "Temporary voice", "Bot", "Runs"] as const;
const STATES: Record<string, Key> = { done: "Done", running: "Running", failed: "Failed", interrupted: "Interrupted" };
export default function Automation(props: Props & { backups: boolean }) {
  const { t, plan, backups } = props;
  const { data: page, error } = useRead(useGuildReads().automation, undefined);
  const [draft, set] = useState<Config>();
  const [tab, select] = useState(0);
  if (!page)
    return (
      <>
        {error ? t("Check administrator permissions.") : <Pending />}
        {error && backups && <Backups {...props} />}
      </>
    );
  const c = draft ?? page.config,
    patch = (v: Partial<Config>) => set((old) => ({ ...(old ?? page.config), ...v }));
  const parsed = automation.safeParse(c);
  const field = parsed.success ? null : String(parsed.error.issues[0]?.path[0]);
  const invalid = field ? ["rules", "commands", "lobbies", "profile"].indexOf(field) : -1;
  const dirty = stableStringify(c) !== stableStringify(page.config);
  const editor = { ...props, c, patch };
  return (
    <div className="tabbed">
      {!backups && (
        <div className="switcher automation-tabs flex-wrap">
          {TABS.map((name, i) => (
            <button key={name} aria-pressed={tab === i} onClick={() => select(i)}>
              {t(name)}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (parsed.success && dirty) plan({ config: parsed.data, previous: page.config }, "automation");
        }}
      >
        {!backups && tab !== 4 && (
          <p className="text-muted text-sm">
            {t("Review includes edits on all tabs. The bot checks for changes every 30 seconds.")}
          </p>
        )}
        {backups ? (
          <Schedule {...editor} />
        ) : tab === 0 ? (
          <Workflows {...editor} />
        ) : tab === 1 ? (
          <Command {...editor} />
        ) : tab === 2 ? (
          <Voice {...editor} />
        ) : tab === 3 ? (
          <Profile {...editor} />
        ) : (
          <div>
            {page.history.length === 0 && t("No runs yet.")}
            {page.history.map((r, i) => (
              <div key={i} className="line flex-wrap justify-between">
                <strong>{r.label}</strong>
                {new Date(r.created).toLocaleString(t.lang)} · {lookup(t, STATES, r.status)}
              </div>
            ))}
          </div>
        )}
        {invalid >= 0 && invalid !== tab && (
          <button type="button" className="notice warn text-left" onClick={() => select(invalid)}>
            {t("Check the fields under “{tab}”", { tab: t(TABS[invalid]!) })}
          </button>
        )}
        {tab !== 4 && (
          <SaveBar
            t={t}
            dirty={dirty}
            error={parsed.success ? undefined : t("Check required fields and formats")}
            discard={() => set(undefined)}
          />
        )}
      </form>
      {backups && <Backups {...props} />}
    </div>
  );
}
