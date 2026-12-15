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

function Files({ value, patch, ja }: Editor) {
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
        {ja ? "添付ファイル" : "Attachments"} · 8 MiB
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
            {ja ? "外す" : "Remove"}
          </button>
        </div>
      ))}
      {error && (
        <p role="alert">
          {ja ? "読み込み失敗。合計8 MiB、10件までです。" : "Could not load files. Limit 10 files, 8 MiB total."}
        </p>
      )}
    </div>
  );
}

type Composer = Editor & { remember: (member: { id: string; username: string }) => void };
function Blocks(props: Composer) {
  const { value, patch, ja } = props;
  const list = value.sections!;
  return (
    <div className="space-y-3">
      <label>
        {ja ? "アクセント色" : "Accent"}{" "}
        <input type="color" value={value.accent ?? "#808080"} onChange={(e) => patch({ accent: e.target.value })} />
      </label>
      {list.map((s, i) => (
        <div key={i}>
          <MessageText
            extra={(insert) => <Insert {...props} insert={insert} />}
            label={(ja ? "テキスト " : "Text ") + (i + 1)}
            value={s}
            limit={4000}
            change={(text) => patch({ sections: list.map((v, j) => (i === j ? text : v)) })}
          />
          {list.length > 1 && (
            <Order
              ja={ja}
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
        {ja ? "区切りとテキストを追加" : "Add divider & text"}
      </Button>
    </div>
  );
}

function Delivery({ value: v, patch, ja }: Editor) {
  const sender = v.sender;
  const interactive = v.controls?.some((c) => c.type !== "link");
  return (
    <div className="space-y-3">
      <label className="check">
        <input type="checkbox" checked={!!v.mentions} onChange={(e) => patch({ mentions: e.target.checked })} />
        <span>
          {ja ? "メンション通知を送る" : "Send mention notifications"}
          <small>
            {ja
              ? "オフの場合、@everyone やロールへのメンションは表示だけで通知されません。"
              : "When off, mentions render but nobody is notified."}
          </small>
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
          {ja ? "送信者の名前とアイコンを変える" : "Custom sender name and icon"}
          <small>
            {interactive
              ? ja
                ? "ボタンやメニューがあるメッセージでは使えません。"
                : "Not available with buttons or menus."
              : ja
                ? "Webhook経由で送信します。"
                : "Sent through a webhook."}
          </small>
        </span>
      </label>
      {sender && (
        <div className="grid grid-cols-2 gap-3">
          <label>
            {ja ? "送信者名" : "Name"}
            <input
              maxLength={80}
              value={sender.username}
              onChange={(e) => patch({ sender: { ...sender, username: e.target.value } })}
            />
          </label>
          <label>
            {ja ? "アイコン画像のURL" : "Avatar URL"}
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
              {ja ? "日時を指定して送る" : "Schedule delivery"}
              <small>{ja ? "毎日・毎週の繰り返しもできます。" : "Can repeat daily or weekly."}</small>
            </span>
          </label>
          {v.at && (
            <div className="grid grid-cols-2 gap-3">
              <label>
                {ja ? "送信日時" : "Send at"}{" "}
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
                {ja ? "繰り返し" : "Repeat"}
                <select
                  value={v.repeat ?? ""}
                  onChange={(e) => patch({ repeat: (e.target.value || undefined) as Publication["repeat"] })}
                >
                  <option value="">{ja ? "一度だけ" : "Once"}</option>
                  <option value="daily">{ja ? "毎日" : "Daily"}</option>
                  <option value="weekly">{ja ? "毎週" : "Weekly"}</option>
                </select>
              </label>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Format({ value: v, patch, ja }: Editor) {
  const joined = v.sections?.join("\n\n") ?? "";
  const formats = [
    {
      v2: false,
      label: ja ? "通常メッセージ" : "Message",
      note: ja ? "本文・Embed・添付ファイル" : "Text, embeds and files",
      blocked: joined.length > 2000,
    },
    {
      v2: true,
      label: ja ? "テキストブロック" : "Text blocks",
      note: ja ? "区切り線で分けた長文（V2）" : "Long text with dividers (V2)",
      blocked: !!(v.embeds?.length || v.files?.length),
    },
  ];
  return (
    <div className="format-choice" role="radiogroup" aria-label={ja ? "形式" : "Format"}>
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
  const { value: v, patch, ja, data } = props;
  return (
    <>
      <section className="compose-section">
        <h2>{ja ? "送信先と形式" : "Destination & format"}</h2>
        <fieldset disabled={!!v.edit}>
          <label>
            {ja ? "送信先チャンネル" : "Channel"}
            <ChannelPicker
              announcement
              data={data}
              ja={ja}
              value={v.channel}
              change={(channel) => patch({ channel })}
            />
          </label>
        </fieldset>
        <Format {...props} />
      </section>
      <section className="compose-section">
        <h2>{ja ? "内容" : "Content"}</h2>
        {v.sections ? (
          <Blocks {...props} />
        ) : (
          <>
            <MessageText
              label={ja ? "本文" : "Message"}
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
        <h2>{ja ? "ボタン・メニュー" : "Buttons & menus"}</h2>
        <Controls {...props} />
      </section>
      <section className="compose-section">
        <h2>{ja ? "送り方" : "Delivery"}</h2>
        <Delivery {...props} />
      </section>
    </>
  );
}
