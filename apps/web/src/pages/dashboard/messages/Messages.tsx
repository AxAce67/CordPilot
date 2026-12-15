import { channelGroups, ChannelIcon } from "../Channels";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { guildApi } from "../../../api";
import { useAccount } from "../reads";
import { Button } from "../../../components/ui";
import { History, JsonEditor, Library } from "./Library";
import { Preview } from "./Preview";
import { Compose } from "./Compose";
import { MessageSchema, type Editor, type Publication } from "./types";

type Props = Pick<Editor, "id" | "ja" | "data"> & { go: (id: string) => void };

function problem(ja: boolean, message: string, path: PropertyKey[]) {
  const hints: Record<string, [string, string]> = {
    "Empty message": [
      "本文、Embed、ファイル、ボタンのいずれかを追加してください。",
      "Add text, an embed, a file or a button.",
    ],
    "Empty embed": [
      "空のEmbedがあります。タイトルや説明を追加してください。",
      "Add a title or description to the empty embed.",
    ],
    "6000": ["Embedの合計は6,000文字までです。", "Embeds can contain up to 6,000 characters in total."],
    V2: ["テキストブロックの合計は4,000文字までです。", "Text blocks can contain up to 4,000 characters in total."],
    Webhook: ["WebhookのURLは投稿できません。", "Remove webhook URLs before posting."],
  };
  const field = String(path[0]);
  const label: Record<string, string> = {
    controls: "ボタン・メニュー",
    embeds: "Embed",
    sender: "送信者",
    files: "添付ファイル",
    sections: "テキストブロック",
    content: "本文",
  };
  return (
    hints[message]?.[ja ? 0 : 1] ??
    (ja ? (label[field] ?? field) + "の入力を確認してください。" : "Check input · " + path.join("."))
  );
}

export function Messages({ id, ja, data, go }: Props) {
  const [params] = useSearchParams();
  const from = params.get("from");
  const { data: me } = useAccount();
  const [members, remember] = useState(new Map<string, string>());
  const [tab, select] = useState(0);
  const channels = channelGroups(data).flatMap((g) => g.channels);
  const initial = channels.find(
    (c) => c.id === params.get("channel") && ["text", "announcement"].includes(c.type ?? "text"),
  );
  const [value, set] = useState<Publication>({ channel: initial?.id ?? "" });
  const target = channels.find((c) => c.id === value.channel);
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  const [images, show] = useState(!from);
  const open = (v: Publication) => {
    set(v);
    select(0);
    fail(false);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    if (!from) return;
    let live = true;
    wait(true);
    show(false);
    guildApi(id)
      .detail(from, 1)
      .then(
        ({ publication: v }) => {
          if (!live) return;
          if (v) open(v.at && Date.parse(v.at) <= Date.now() ? { ...v, at: undefined, repeat: undefined } : v);
          else fail(true);
        },
        () => {
          if (live) fail(true);
        },
      )
      .finally(() => {
        if (live) wait(false);
      });
    return () => {
      live = false;
    };
  }, [id, from]);
  const review = async () => {
    wait(true);
    fail(false);
    try {
      go((await guildApi(id).publish(value)).operationId);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  };
  const parsed = MessageSchema.safeParse(value);
  const invalid = parsed.error?.issues[0];
  const expired = value.at && Date.parse(value.at) <= Date.now();
  const tabs = ja
    ? ["作成", "下書き・テンプレート", "送信履歴・予約", "JSON"]
    : ["Compose", "Saved", "Delivery", "JSON"];
  return (
    <fieldset className="manage min-w-0" disabled={busy}>
      <div className="switcher mb-6 flex-wrap">
        {tabs.map((label, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="notice danger mb-4">
          {ja
            ? "送信先のチャンネルと、Botの送信権限を確認してください。"
            : "Check the destination channel and the bot's permissions."}
        </p>
      )}
      {tab === 0 && (
        <div className="split">
          <div className="stack">
            <button
              type="button"
              className="link min-[741px]:hidden"
              onClick={() => document.getElementById("post-preview")?.scrollIntoView({ block: "center" })}
            >
              {ja ? "プレビューへ移動" : "Jump to preview"}
            </button>
            {value.edit && (
              <p className="notice">
                {ja
                  ? "送信済みのメッセージを編集しています。送信先と形式は変えられません。"
                  : "Editing a sent message. Destination and format are locked."}{" "}
                <button className="link" onClick={() => set({ ...value, edit: undefined })}>
                  {ja ? "新しいメッセージとして送る" : "Send as a new message"}
                </button>
              </p>
            )}
            <Compose
              remember={(m) => remember((old) => new Map(old).set("@" + m.id, "@" + m.username))}
              {...{ id, ja, data, value }}
              patch={(v) => set((old) => ({ ...old, ...v }))}
            />
          </div>
          <aside id="post-preview" className="space-y-4 min-w-0 min-[741px]:sticky min-[741px]:top-24">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <strong>{ja ? "プレビュー" : "Preview"}</strong>
              <label className="check text-xs text-muted">
                <input type="checkbox" checked={images} onChange={(e) => show(e.target.checked)} />
                {ja ? "外部画像を表示" : "Load external images"}
              </label>
            </div>
            <div className="rounded-lg overflow-hidden bg-[#313338]">
              <div className="flex items-center gap-2 border-b border-black/30 px-4 py-3 text-white font-medium">
                <ChannelIcon type={target?.type} />
                <span className="truncate">{target?.name ?? (ja ? "送信先未選択" : "No destination")}</span>
              </div>
              <div className="max-h-[52vh] overflow-auto">
                <Preview {...{ value, ja, images, data, members }} />
              </div>
            </div>
            {invalid && value.channel && (
              <p className="notice warn" role="status">
                {problem(ja, invalid.message, invalid.path)}
              </p>
            )}
            {!value.channel && (
              <p className="text-muted text-sm">
                {ja ? "送信先チャンネルを選ぶと送信できます。" : "Choose a channel to continue."}
              </p>
            )}
            {expired && (
              <p className="notice warn">{ja ? "送信日時は未来の日時にしてください。" : "Choose a future date."}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button disabled={!parsed.success || !!expired} onClick={review}>
                {value.at ? (ja ? "予約の内容を確認" : "Review schedule") : ja ? "送信内容を確認" : "Review message"}
              </Button>
              <Button variant="secondary" onClick={() => select(1)}>
                {ja ? "下書きとして保存" : "Save as draft"}
              </Button>
            </div>
          </aside>
        </div>
      )}
      {tab === 1 && me && (
        <Library {...{ ja, open, value }} storage={"cordpilot.messages." + me.discordId + "." + id} />
      )}
      {tab === 2 && <History {...{ id, ja, go, open }} />}
      {tab === 3 && <JsonEditor {...{ ja, open, value }} />}
    </fieldset>
  );
}
