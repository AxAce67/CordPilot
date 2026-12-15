import { lookup, type Key, type T } from "../../../i18n";
import { ask } from "../../../components/confirm";
import { useEffect, useState } from "react";
import { guildApi, type DeliveryHistory } from "../../../api";
import { Button } from "../../../components/ui";
import { MessageSchema, type Publication } from "./types";
import { Pending } from "../Pending";

type Open = { t: T; open: (v: Publication) => void };
export function JsonEditor({ t, open, value }: Open & { value: Publication }) {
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
          {t("Check these fields:")} {error}
        </p>
      )}
      <div className="flex gap-2 flex-wrap">
        <Button onClick={load}>{t("Import")}</Button>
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
          {t("Export")}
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

export function Library({ t, open, value, storage }: Open & { value: Publication; storage: string }) {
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
      <p className="text-muted">{t("Saved in this browser. Templates exclude schedules and edit targets.")}</p>
      <label>
        {t("Name")}
        <input placeholder={t("e.g. Weekly update")} value={name} onChange={(e) => set(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        {[false, true].map((template) => (
          <Button
            key={String(template)}
            disabled={!name.trim()}
            variant={template ? "secondary" : "primary"}
            onClick={() => save(template)}
          >
            {template ? t("Save template") : t("Save draft")}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="notice danger">
          {t("Check browser storage and available space.")}
        </p>
      )}
      {entries.length === 0 && <p className="empty">{t("Nothing saved yet.")}</p>}
      <div>
        {entries.map((row, i) => (
          <div key={i} className="line">
            <span className="status" data-tone={row.template ? "info" : undefined}>
              {row.template ? t("Template") : t("Draft")}
            </span>
            <button className="name" title={t("Open in composer")} onClick={() => open(row.value)}>
              {row.name}
            </button>
            <button onClick={() => update([{ ...row, name: t("{name} copy", { name: row.name }) }, ...entries])}>
              {t("Duplicate")}
            </button>
            <button
              onClick={async () => {
                if (
                  await ask({
                    title: t("Delete “{name}”?", { name: row.name }),
                    body: t("Removes it from this browser."),
                    action: t("Delete"),
                    danger: true,
                  })
                )
                  update(entries.filter((_, j) => j !== i));
              }}
            >
              {t("Delete")}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

const STATES: Record<string, Key> = { queued: "Queued", failed: "Delivery failed", sending: "Sending" };

export function History({ t, open, id, go }: Open & { id: string; go: (id: string) => void }) {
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
  const empty = <p className="text-muted">{t("Nothing yet.")}</p>;
  return (
    <fieldset disabled={busy} className="space-y-4">
      {error && (
        <p role="alert" className="notice danger">
          {t("Request failed. Reload and try again.")}
        </p>
      )}
      {!history && !error && <Pending />}
      {history && (
        <>
          <h2>{t("Scheduled posts")}</h2>
          {history.jobs.length === 0 && empty}
          {history.jobs.map((j) => (
            <div className="line flex-wrap" key={j.id}>
              <div className="name">
                <small className="text-muted">
                  <span
                    className="status"
                    data-tone={j.state === "failed" ? "danger" : j.state === "queued" ? "info" : undefined}
                  >
                    {lookup(t, STATES, j.state)}
                  </span>{" "}
                  {new Date(j.at).toLocaleString(t.lang)} {j.repeat && t(j.repeat === "daily" ? "Daily" : "Weekly")}
                </small>
                <p>{j.title}</p>
              </div>
              <button onClick={() => go(j.id)}>{t("Details")}</button>
              {j.state === "queued" && (
                <button
                  onClick={async () => {
                    if (
                      await ask({
                        title: t("Stop future deliveries?"),
                        body: t("“{title}” will no longer be sent.", { title: j.title }),
                        action: t("Stop"),
                        danger: true,
                      })
                    )
                      void run(async () => {
                        await api.stop(j.id);
                        set(await api.messages());
                      });
                  }}
                >
                  {t("Stop")}
                </button>
              )}
            </div>
          ))}
          <h2 className="pt-5">{t("Sent")}</h2>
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
                <small className="text-muted">{new Date(s.at).toLocaleString(t.lang)}</small>
                <button onClick={() => run(() => edit(s.id))}>{t("Duplicate")}</button>
                {!s.custom && <button onClick={() => run(() => edit(s.id, s.messageId))}>{t("Edit")}</button>}
                {Object.entries({
                  pin_message: t("Pin"),
                  unpin_message: t("Unpin"),
                  delete_messages: t("Delete"),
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
