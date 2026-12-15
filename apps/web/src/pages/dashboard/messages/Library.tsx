import { ask } from "../../../components/confirm";
import { useEffect, useState } from "react";
import { guildApi, type DeliveryHistory } from "../../../api";
import { Button } from "../../../components/ui";
import { MessageSchema, type Publication } from "./types";
import { Pending } from "../Pending";

type Open = { ja: boolean; open: (v: Publication) => void };
export function JsonEditor({ ja, open, value }: Open & { value: Publication }) {
  const [text, set] = useState(JSON.stringify(value, null, 2));
  const [error, fail] = useState("");
  const load = () => {
    try {
      const result = MessageSchema.safeParse(JSON.parse(text));
      if (result.success) return open(result.data);
      fail(result.error.issues.map((i) => i.path.join(".") || "JSON").join(", "));
    } catch {
      fail("JSON");
    }
  };
  return (
    <div className="stack">
      <label>
        JSON
        <textarea
          rows={14}
          className="font-mono"
          spellCheck={false}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="notice danger">
          {ja ? "この項目を確認してください: " : "Check these fields: "}
          {error}
        </p>
      )}
      <div className="flex gap-2 flex-wrap">
        <Button onClick={load}>{ja ? "読み込む" : "Import"}</Button>
        <Button
          variant="secondary"
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
            a.download = "cordpilot.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          {ja ? "書き出す" : "Export"}
        </Button>
      </div>
    </div>
  );
}

type Entry = { name: string; template: boolean; value: Publication };
function saved(key: string): Entry[] {
  const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(rows)) throw Error();
  return rows;
}

export function Library({ ja, open, value, storage }: Open & { value: Publication; storage: string }) {
  const [name, set] = useState("");
  const [entries, list] = useState<Entry[]>([]);
  const [error, fail] = useState(false);
  useEffect(() => {
    try {
      list(saved(storage));
    } catch {
      fail(true);
    }
  }, [storage]);
  const update = (rows: Entry[]) => {
    try {
      localStorage.setItem(storage, JSON.stringify(rows));
      list(rows);
      set("");
      fail(false);
    } catch {
      fail(true);
    }
  };
  const save = (template: boolean) =>
    update([
      {
        name: name.trim(),
        template,
        value: template ? { ...value, edit: undefined, at: undefined, repeat: undefined } : value,
      },
      ...entries,
    ]);
  return (
    <div className="stack max-w-xl">
      <p className="text-muted">
        {ja
          ? "このブラウザに保存します。テンプレートには予約日時・編集対象を含めません。"
          : "Saved in this browser. Templates exclude schedules and edit targets."}
      </p>
      <label>
        {ja ? "保存する名前" : "Name"}
        <input
          placeholder={ja ? "例: 週次のお知らせ" : "e.g. Weekly update"}
          value={name}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {[false, true].map((t) => (
          <Button key={String(t)} disabled={!name.trim()} variant={t ? "secondary" : "primary"} onClick={() => save(t)}>
            {t ? (ja ? "テンプレートに保存" : "Save template") : ja ? "下書きに保存" : "Save draft"}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="notice danger">
          {ja ? "端末の保存容量やブラウザの設定を確認してください。" : "Check browser storage and available space."}
        </p>
      )}
      {entries.length === 0 && (
        <p className="empty">{ja ? "保存したメッセージはまだありません。" : "Nothing saved yet."}</p>
      )}
      <div>
        {entries.map((row, i) => (
          <div key={i} className="line">
            <span className="status" data-tone={row.template ? "info" : undefined}>
              {row.template ? (ja ? "テンプレート" : "Template") : ja ? "下書き" : "Draft"}
            </span>
            <button className="name" title={ja ? "作成画面で開く" : "Open in composer"} onClick={() => open(row.value)}>
              {row.name}
            </button>
            <button onClick={() => update([{ ...row, name: row.name + (ja ? " のコピー" : " copy") }, ...entries])}>
              {ja ? "複製" : "Duplicate"}
            </button>
            <button
              onClick={async () => {
                if (
                  await ask({
                    title: ja ? `「${row.name}」を削除しますか？` : `Delete “${row.name}”?`,
                    body: ja ? "この端末に保存した内容が消えます。" : "Removes it from this browser.",
                    action: ja ? "削除する" : "Delete",
                    danger: true,
                  })
                )
                  update(entries.filter((_, j) => j !== i));
              }}
            >
              {ja ? "削除" : "Delete"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function History({ ja, open, id, go }: Open & { id: string; go: (id: string) => void }) {
  const [history, set] = useState<DeliveryHistory>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  const api = guildApi(id);
  useEffect(() => {
    guildApi(id)
      .messages()
      .then(set, () => fail(true));
  }, [id]);
  async function run(fn: () => Promise<void>) {
    fail(false);
    wait(true);
    try {
      await fn();
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  const edit = async (op: string, edit?: string) => {
    const v = (await api.detail(op, 1)).publication;
    if (!v) throw Error();
    open({ ...v, at: undefined, repeat: undefined, edit });
  };
  const states: Record<string, string> = { queued: "予約中", failed: "配信失敗", sending: "送信中" };
  const empty = <p className="text-muted">{ja ? "まだありません。" : "Nothing yet."}</p>;
  return (
    <fieldset disabled={busy} className="space-y-4">
      {error && (
        <p role="alert" className="notice danger">
          {ja ? "操作できませんでした。再読み込みしてください。" : "Request failed. Reload and try again."}
        </p>
      )}
      {!history && !error && <Pending />}
      {history && (
        <>
          <h2>{ja ? "予約配信" : "Scheduled"}</h2>
          {history.jobs.length === 0 && empty}
          {history.jobs.map((j) => (
            <div className="line flex-wrap" key={j.id}>
              <div className="name">
                <small className="text-muted">
                  <span
                    className="status"
                    data-tone={j.state === "failed" ? "danger" : j.state === "queued" ? "info" : undefined}
                  >
                    {ja ? states[j.state] : j.state}
                  </span>{" "}
                  {new Date(j.at).toLocaleString()}{" "}
                  {j.repeat && (ja ? (j.repeat === "daily" ? "毎日" : "毎週") : j.repeat)}
                </small>
                <p>{j.title}</p>
              </div>
              <button onClick={() => go(j.id)}>{ja ? "詳細" : "Details"}</button>
              {j.state === "queued" && (
                <button
                  onClick={async () => {
                    if (
                      await ask({
                        title: ja ? "以降の配信を停止しますか？" : "Stop future deliveries?",
                        body: ja
                          ? `「${j.title}」の予約は送信されなくなります。`
                          : `“${j.title}” will no longer be sent.`,
                        action: ja ? "停止する" : "Stop",
                        danger: true,
                      })
                    )
                      void run(async () => {
                        await api.stop(j.id);
                        set(await api.messages());
                      });
                  }}
                >
                  {ja ? "停止" : "Stop"}
                </button>
              )}
            </div>
          ))}
          <h2 className="pt-5">{ja ? "送信履歴" : "Sent"}</h2>
          {!history.sent.length && empty}
          {history.sent.map((s) => (
            <div key={s.messageId} className="space-y-1 border-b border-border pb-3">
              <a
                className="link"
                href={"https://discord.com/channels/" + id + "/" + s.channel + "/" + s.messageId}
                target="_blank"
                rel="noreferrer"
              >
                {s.title}
              </a>
              <div className="line flex-wrap">
                <small className="text-muted">{new Date(s.at).toLocaleString()}</small>
                <button onClick={() => run(() => edit(s.id))}>{ja ? "複製" : "Duplicate"}</button>
                {!s.custom && (
                  <button onClick={() => run(() => edit(s.id, s.messageId))}>{ja ? "編集" : "Edit"}</button>
                )}
                {Object.entries({
                  pin_message: ja ? "ピン留め" : "Pin",
                  unpin_message: ja ? "ピン解除" : "Unpin",
                  delete_messages: ja ? "削除" : "Delete",
                }).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() =>
                      run(async () => go((await api.messageAction(s.channel, s.messageId, key)).operationId))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </fieldset>
  );
}
