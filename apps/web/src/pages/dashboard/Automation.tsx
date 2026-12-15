import { useGuildReads, useRead } from "./reads";
import { Pending } from "./Pending";
import { useState } from "react";
import { automation, type Automation as Config } from "../../../../../packages/core/src/automation/schema";
import { stableStringify } from "../../../../../packages/core/src/util";
import { Group, SaveBar, type Props } from "./Fields";
import { Backups } from "./Backups";
import { Workflows, Command, type Editor } from "./Workflows";
import { Voice, Profile } from "./BotSettings";
function Schedule({ c, ja, patch }: Editor) {
  return (
    <Group
      title={ja ? "定期バックアップ" : "Scheduled backups"}
      description={
        ja
          ? "次の保存時に古い世代から削除します。手動保存も対象です。"
          : "Oldest snapshots, including manual ones, expire on the next save."
      }
    >
      <div className="grid w-full gap-4 sm:grid-cols-2">
        <label>
          {ja ? "保存の頻度" : "Frequency"}
          <select value={c.schedule} onChange={(e) => patch({ schedule: e.target.value as Config["schedule"] })}>
            <option value="off">{ja ? "オフ" : "Off"}</option>
            <option value="daily">{ja ? "毎日" : "Daily"}</option>
            <option value="weekly">{ja ? "毎週" : "Weekly"}</option>
          </select>
        </label>
        <label>
          {ja ? "保存する世代数" : "Copies to retain"}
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
export default function Automation(props: Props & { backups: boolean }) {
  const { ja, plan, backups } = props;
  const { data: page, error } = useRead(useGuildReads().automation, undefined);
  const [draft, set] = useState<Config>();
  const tabs = ja
    ? ["ルール", "コマンド", "一時VC", "Bot設定", "実行履歴"]
    : ["Rules", "Commands", "Voice", "Bot", "History"];
  const [tab, select] = useState(0);
  if (!page)
    return (
      <>
        {error ? ja ? "管理者権限を確認してください。" : "Check administrator permissions." : <Pending />}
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
          {tabs.map((t, i) => (
            <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>
              {t}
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
            {ja
              ? "変更案には他のタブの編集も含まれます。適用後、Botが約30秒ごとに設定を読み込みます。"
              : "Review includes edits on all tabs. The bot checks for changes every 30 seconds."}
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
            {page.history.length === 0 && (ja ? "実行履歴はありません。" : "No runs yet.")}
            {page.history.map((r, i) => (
              <div key={i} className="line flex-wrap justify-between">
                <strong>{r.label}</strong>
                {new Date(r.created).toLocaleString()} ·{" "}
                {ja
                  ? ((
                      { done: "完了", running: "実行中", failed: "失敗", interrupted: "中断" } as Record<string, string>
                    )[r.status] ?? r.status)
                  : r.status}
              </div>
            ))}
          </div>
        )}
        {invalid >= 0 && invalid !== tab && (
          <button type="button" className="notice warn text-left" onClick={() => select(invalid)}>
            {ja ? "「" + tabs[invalid] + "」タブの入力を確認してください" : "Check fields in " + tabs[invalid]}
          </button>
        )}
        {tab !== 4 && (
          <SaveBar
            ja={ja}
            dirty={dirty}
            error={
              parsed.success
                ? undefined
                : ja
                  ? "必須項目と入力形式を確認してください"
                  : "Check required fields and formats"
            }
            discard={() => set(undefined)}
          />
        )}
      </form>
      {backups && <Backups {...props} />}
    </div>
  );
}
