import { useState } from "react";
import { Button } from "../../../components/ui";
import { MessageText } from "../../../components/MessageText";
import { ChannelPicker } from "../Channels";
import { Embeds, Order, order } from "./EmbedEditor";
import { Insert, Controls } from "./Controls";
import { fileLimit, localTime, type Editor, type Publication } from "./types";

function read(file: File) {
  return new Promise<{ name: string; data: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: String(reader.result).split(",")[1]! });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function Files({ value, patch, t }: Editor) {
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  const files = value.files ?? [];
  const add = async (list: File[]) => {
    wait(true);
    fail(false);
    try {
      if (
        list.length + files.length > 10 ||
        list.reduce((n, f) => n + f.size, 0) + files.reduce((n, f) => n + f.data.replace(/=+$/, "").length * 0.75, 0) >
          fileLimit
      )
        throw Error();
      patch({ files: [...files, ...(await Promise.all(list.map(read)))] });
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  };
  return (
    <div>
      <label>
        {t("Attachments")} · 8 MiB
        <input
          type="file"
          multiple
          disabled={busy}
          onChange={(e) => {
            void add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </label>
      {files.map((f, i) => (
        <div className="line justify-between" key={i}>
          {f.name}
          <button type="button" disabled={busy} onClick={() => patch({ files: files.filter((_, j) => j !== i) })}>
            {t("Remove")}
          </button>
        </div>
      ))}
      {error && <p role="alert">{t("Could not load files. Limit 10 files, 8 MiB total.")}</p>}
    </div>
  );
}

type Composer = Editor & { remember: (member: { id: string; username: string }) => void };
function Blocks(props: Composer) {
  const { value, patch, t } = props;
  const list = value.sections!;
  return (
    <div className="space-y-3">
      <label>
        {t("Accent")}{" "}
        <input type="color" value={value.accent ?? "#808080"} onChange={(e) => patch({ accent: e.target.value })} />
      </label>
      {list.map((s, i) => (
        <div key={i}>
          <MessageText
            extra={(insert) => <Insert {...props} insert={insert} />}
            label={t("Text {n}", { n: i + 1 })}
            value={s}
            limit={4000}
            change={(text) => patch({ sections: list.map((v, j) => (i === j ? text : v)) })}
          />
          {list.length > 1 && (
            <Order
              t={t}
              index={i}
              count={list.length}
              move={(d) => patch({ sections: order(list, i, d) })}
              remove={() => patch({ sections: list.filter((_, j) => j !== i) })}
            />
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={list.length >= 8}
        onClick={() => patch({ sections: [...list, ""] })}
      >
        {t("Add divider & text")}
      </Button>
    </div>
  );
}

function Delivery({ value: v, patch, t }: Editor) {
  const sender = v.sender;
  const interactive = v.controls?.some((c) => c.type !== "link");
  return (
    <div className="space-y-3">
      <label className="check">
        <input type="checkbox" checked={!!v.mentions} onChange={(e) => patch({ mentions: e.target.checked })} />
        <span>
          {t("Send mention notifications")}
          <small>{t("When off, mentions render but nobody is notified.")}</small>
        </span>
      </label>
      <label className="check">
        <input
          type="checkbox"
          disabled={interactive}
          checked={!!sender}
          onChange={(e) => patch({ sender: e.target.checked ? { username: "" } : undefined })}
        />
        <span>
          {t("Custom sender name and icon")}
          <small>{interactive ? t("Not available with buttons or menus.") : t("Sent through a webhook.")}</small>
        </span>
      </label>
      {sender && (
        <div className="grid grid-cols-2 gap-3">
          <label>
            {t("Sender name")}
            <input
              maxLength={80}
              value={sender.username}
              onChange={(e) => patch({ sender: { ...sender, username: e.target.value } })}
            />
          </label>
          <label>
            {t("Avatar URL")}
            <input
              type="url"
              placeholder="https://"
              value={sender.avatar_url ?? ""}
              onChange={(e) => patch({ sender: { ...sender, avatar_url: e.target.value || undefined } })}
            />
          </label>
        </div>
      )}
      {!v.edit && (
        <>
          <label className="check">
            <input
              type="checkbox"
              checked={!!v.at}
              onChange={(e) =>
                patch({
                  at: e.target.checked
                    ? new Date(Math.ceil(Date.now() / 60000) * 60000 + 3600000).toISOString()
                    : undefined,
                  repeat: undefined,
                })
              }
            />
            <span>
              {t("Schedule delivery")}
              <small>{t("Can repeat daily or weekly.")}</small>
            </span>
          </label>
          {v.at && (
            <div className="grid grid-cols-2 gap-3">
              <label>
                {t("Send at")}{" "}
                <small className="inline text-muted">{Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
                <input
                  type="datetime-local"
                  value={localTime(v.at)}
                  onChange={(e) => {
                    if (e.target.value) patch({ at: new Date(e.target.value).toISOString() });
                  }}
                />
              </label>
              <label>
                {t("Repeat")}
                <select
                  value={v.repeat ?? ""}
                  onChange={(e) => patch({ repeat: (e.target.value || undefined) as Publication["repeat"] })}
                >
                  <option value="">{t("Once")}</option>
                  <option value="daily">{t("Daily")}</option>
                  <option value="weekly">{t("Weekly")}</option>
                </select>
              </label>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Format({ value: v, patch, t }: Editor) {
  const joined = v.sections?.join("\n\n") ?? "";
  const formats = [
    {
      v2: false,
      label: t("Plain message"),
      note: t("Text, embeds and files"),
      blocked: joined.length > 2000,
    },
    {
      v2: true,
      label: t("Text blocks"),
      note: t("Long text with dividers (V2)"),
      blocked: !!(v.embeds?.length || v.files?.length),
    },
  ];
  return (
    <div className="format-choice" role="radiogroup" aria-label={t("Format")}>
      {formats.map((f) => (
        <button
          key={f.label}
          type="button"
          role="radio"
          aria-checked={!!v.sections === f.v2}
          disabled={!!v.edit || (f.blocked && !!v.sections !== f.v2)}
          onClick={() => {
            if (!!v.sections === f.v2) return;
            patch(
              v.sections
                ? { sections: undefined, accent: undefined, content: joined }
                : { content: undefined, sections: [v.content ?? ""] },
            );
          }}
        >
          <strong>{f.label}</strong>
          <small>{f.note}</small>
        </button>
      ))}
    </div>
  );
}

export function Compose(props: Composer) {
  const { value: v, patch, t, data } = props;
  return (
    <>
      <section className="compose-section">
        <h2>{t("Destination & format")}</h2>
        <fieldset disabled={!!v.edit}>
          <label>
            {t("Channel")}
            <ChannelPicker announcement data={data} t={t} value={v.channel} change={(channel) => patch({ channel })} />
          </label>
        </fieldset>
        <Format {...props} />
      </section>
      <section className="compose-section">
        <h2>{t("Content")}</h2>
        {v.sections ? (
          <Blocks {...props} />
        ) : (
          <>
            <MessageText
              label={t("Message")}
              limit={2000}
              value={v.content ?? ""}
              change={(content) => patch({ content })}
              extra={(insert) => <Insert {...props} insert={insert} />}
            />
            <Embeds {...props} />
            <Files {...props} />
          </>
        )}
      </section>
      <section className="compose-section">
        <h2>{t("Buttons & menus")}</h2>
        <Controls {...props} />
      </section>
      <section className="compose-section">
        <h2>{t("When to send")}</h2>
        <Delivery {...props} />
      </section>
    </>
  );
}
