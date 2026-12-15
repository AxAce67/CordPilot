import type { ManagementData } from "../../../api";
import { channelGroups } from "../Channels";
import { MentionNames } from "../../../components/MessageText";
import { BotMessage, Buttons, D, DButton } from "../../../components/discord";
import { Markdown } from "../../../components/MessageText";
import type { Publication, RichEmbed } from "./types";

function picture(src?: string, style = "size-5 rounded-full") {
  if (!src?.startsWith("https://") || !URL.canParse(src) || /webhooks/i.test(src)) return null;
  return <img alt="" referrerPolicy="no-referrer" className={style + " object-cover"} src={src} />;
}

function Rich({ e, images }: { e: RichEmbed; images: boolean }) {
  return (
    <div
      style={{ background: D.embed, borderColor: e.color ?? "#202225" }}
      className="space-y-2 rounded border-l-4 p-3 text-[13px] whitespace-pre-wrap"
    >
      {images && picture(e.thumbnail?.url, "float-right ml-2 size-16 rounded")}
      {e.author && (
        <div className="flex items-center gap-2 font-medium">
          {images && picture(e.author.icon_url)}
          {e.author.name}
        </div>
      )}
      {e.title && <p className={"font-semibold text-base " + (e.url ? "text-sky-300" : "text-white")}>{e.title}</p>}
      {e.description && (
        <p>
          <Markdown text={e.description} />
        </p>
      )}
      <div className="grid grid-cols-3 gap-2">
        {e.fields?.map((f, i) => (
          <div key={i} className={f.inline ? "" : "col-span-3"}>
            <p className="font-semibold text-white">{f.name}</p>
            <Markdown text={f.value} />
          </div>
        ))}
      </div>
      {images && picture(e.image?.url, "max-h-64 max-w-full rounded")}
      {(e.footer || e.timestamp) && (
        <div className="clear-both flex items-center gap-1 text-xs">
          {images && picture(e.footer?.icon_url)}
          {[e.footer?.text, e.timestamp && new Date(e.timestamp).toLocaleString()].filter(Boolean).join(" · ")}
        </div>
      )}
    </div>
  );
}

export function Preview({
  value: v,
  ja,
  images = false,
  data,
  members,
}: {
  members?: Map<string, string>;
  data?: ManagementData;
  value: Publication;
  ja: boolean;
  images?: boolean;
}) {
  const names = new Map<string, string>(members);
  if (data) {
    for (const c of channelGroups(data).flatMap((g) => g.channels)) names.set("#" + c.id, "#" + c.name);
    for (const r of data.roles) names.set("@&" + r.id, "@" + r.name);
  }
  const controls = (
    <Buttons>
      {v.controls?.map((c, i) =>
        c.type === "menu" ? (
          <div key={i} className="w-full rounded bg-black/30 px-3 py-2">
            {c.label} ▾
          </div>
        ) : (
          <DButton key={i}>
            {c.label}
            {c.type === "link" ? " ↗" : ""}
          </DButton>
        ),
      )}
    </Buttons>
  );
  return (
    <MentionNames.Provider value={names}>
      <div style={{ background: D.bg }} className="rounded-lg p-4 [overflow-wrap:anywhere]">
        <BotMessage
          sender={
            v.sender && {
              username: v.sender.username,
              avatar_url: images && !v.sender.avatar_url?.includes("webhooks") ? v.sender.avatar_url : undefined,
            }
          }
          time={v.at ? new Date(v.at).toLocaleString() : ja ? "今日" : "Today"}
        >
          {v.sections ? (
            <div
              style={{ background: D.embed, borderColor: v.accent }}
              className={"rounded p-3 " + (v.accent ? "border-l-4" : "")}
            >
              {v.sections.map((s, i) => (
                <p key={i} className="whitespace-pre-wrap py-2 [&:not(:first-child)]:border-t border-white/20">
                  <Markdown text={s} />
                </p>
              ))}
              {controls}
            </div>
          ) : (
            <>
              {v.content && (
                <p className="whitespace-pre-wrap">
                  <Markdown text={v.content} />
                </p>
              )}
              {v.embeds?.map((e, i) => (
                <Rich e={e} images={images} key={i} />
              ))}
              {v.files?.map((f, i) => (
                <div key={i} className="rounded bg-black/20 p-2">
                  {/\.(png|jpe?g|webp|gif)$/i.test(f.name) && (
                    <img
                      className="mb-1 max-h-56 rounded"
                      alt=""
                      src={
                        "data:image/" +
                        f.name.split(".").pop()!.toLowerCase().replace(/^jpg$/, "jpeg") +
                        ";base64," +
                        f.data
                      }
                    />
                  )}
                  {f.name}
                </div>
              ))}
              {controls}
            </>
          )}
        </BotMessage>
      </div>
    </MentionNames.Provider>
  );
}
