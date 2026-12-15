import { lookup, type Key, type T } from "../../../i18n";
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

type Props = Pick<Editor, "id" | "t" | "data"> & { go: (id: string) => void };

const TABS = ["Compose", "Saved", "Delivery", "JSON"] as const;
const HINTS: Record<string, Key> = {
  "Empty message": "Add text, an embed, a file or a button.",
  "Empty embed": "Add a title or description to the empty embed.",
  "6000": "Embeds can contain up to 6,000 characters in total.",
  V2: "Text blocks can contain up to 4,000 characters in total.",
  Webhook: "Remove webhook URLs before posting.",
};
const FIELDS: Record<string, Key> = {
  controls: "Buttons and menus",
  embeds: "Embed",
  sender: "Sender",
  files: "Attachments",
  sections: "Text blocks",
  content: "Message",
};

function problem(t: T, message: string, path: PropertyKey[]) {
  return HINTS[message]
    ? t(HINTS[message])
    : t("Check the input: {field}", { field: lookup(t, FIELDS, String(path[0])) });
}

export function Messages({ id, t, data, go }: Props) {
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
  return (
    <fieldset className="manage min-w-0" disabled={busy}>
      <div className="switcher mb-6 flex-wrap">
        {TABS.map((label, i) => (
          <button key={label} aria-pressed={tab === i} onClick={() => select(i)}>
            {t(label)}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="notice danger mb-4">
          {t("Check the destination channel and the bot's permissions.")}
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
              {t("Jump to preview")}
            </button>
            {value.edit && (
              <p className="notice">
                {t("Editing a sent message. Destination and format are locked.")}{" "}
                <button className="link" onClick={() => set({ ...value, edit: undefined })}>
                  {t("Send as a new message")}
                </button>
              </p>
            )}
            <Compose
              remember={(m) => remember((old) => new Map(old).set("@" + m.id, "@" + m.username))}
              {...{ id, t, data, value }}
              patch={(v) => set((old) => ({ ...old, ...v }))}
            />
          </div>
          <aside id="post-preview" className="space-y-4 min-w-0 min-[741px]:sticky min-[741px]:top-24">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <strong>{t("Preview")}</strong>
              <label className="check text-xs text-muted">
                <input type="checkbox" checked={images} onChange={(e) => show(e.target.checked)} />
                {t("Load external images")}
              </label>
            </div>
            <div className="rounded-lg overflow-hidden bg-[#313338]">
              <div className="flex items-center gap-2 border-b border-black/30 px-4 py-3 text-white font-medium">
                <ChannelIcon type={target?.type} />
                <span className="truncate">{target?.name ?? t("No destination")}</span>
              </div>
              <div className="max-h-[52vh] overflow-auto">
                <Preview {...{ value, t, images, data, members }} />
              </div>
            </div>
            {invalid && value.channel && (
              <p className="notice warn" role="status">
                {problem(t, invalid.message, invalid.path)}
              </p>
            )}
            {!value.channel && <p className="text-muted text-sm">{t("Choose a channel to continue.")}</p>}
            {expired && <p className="notice warn">{t("Choose a future date.")}</p>}
            <div className="flex flex-wrap gap-2">
              <Button disabled={!parsed.success || !!expired} onClick={review}>
                {value.at ? t("Review schedule") : t("Review message")}
              </Button>
              <Button variant="secondary" onClick={() => select(1)}>
                {t("Save as draft")}
              </Button>
            </div>
          </aside>
        </div>
      )}
      {tab === 1 && me && <Library {...{ t, open, value }} storage={"cordpilot.messages." + me.discordId + "." + id} />}
      {tab === 2 && <History {...{ id, t, go, open }} />}
      {tab === 3 && <JsonEditor {...{ t, open, value }} />}
    </fieldset>
  );
}
