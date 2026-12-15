import { ChevronUp, ChevronDown, Trash2, Plus } from "lucide-react";
import { MessageText } from "../../../components/MessageText";
import { Button } from "../../../components/ui";
import { localTime, embedLength, type Editor, type RichEmbed } from "./types";

export function order<T>(list: T[], index: number, offset: number) {
  const rows = list.slice();
  const [item] = rows.splice(index, 1);
  rows.splice(index + offset, 0, item!);
  return rows;
}
export function Order({
  ja,
  index,
  count,
  move,
  remove,
}: {
  ja: boolean;
  index: number;
  count: number;
  move: (offset: number) => void;
  remove: () => void;
}) {
  return (
    <div className="flex gap-1">
      <button
        type="button"
        disabled={!index}
        className="p-1 disabled:opacity-25"
        aria-label={ja ? "上へ" : "Move up"}
        onClick={() => move(-1)}
      >
        <ChevronUp size={17} />
      </button>
      <button
        type="button"
        disabled={index === count - 1}
        className="p-1 disabled:opacity-25"
        aria-label={ja ? "下へ" : "Move down"}
        onClick={() => move(1)}
      >
        <ChevronDown size={17} />
      </button>
      <button type="button" className="p-1" aria-label={ja ? "削除" : "Remove"} onClick={remove}>
        <Trash2 size={15} />
      </button>
    </div>
  );
}
type Part = { ja: boolean; e: RichEmbed; update: (v: Partial<RichEmbed>) => void };
function Fields({ ja, e, update }: Part) {
  const fields = e.fields ?? [];
  return (
    <div className="space-y-3">
      {fields.map((f, i) => {
        const patch = (delta: Partial<typeof f>) =>
          update({ fields: fields.map((item, j) => (j === i ? { ...item, ...delta } : item)) });
        return (
          <div className="space-y-2 border-l-2 border-border pl-3" key={i}>
            <div className="flex justify-between items-center">
              <label className="check">
                <input type="checkbox" checked={!!f.inline} onChange={(ev) => patch({ inline: ev.target.checked })} />
                {ja ? "横並び" : "Inline"}
              </label>
              <Order
                {...{ ja, index: i, count: fields.length }}
                remove={() => update({ fields: fields.filter((_, j) => i !== j) })}
                move={(d) => update({ fields: order(fields, i, d) })}
              />
            </div>
            <input
              placeholder={ja ? "項目名" : "Field name"}
              required
              maxLength={256}
              value={f.name}
              onChange={(ev) => patch({ name: ev.target.value })}
            />
            <textarea
              placeholder={ja ? "内容" : "Value"}
              required
              maxLength={1024}
              value={f.value}
              onChange={(ev) => patch({ value: ev.target.value })}
            />
          </div>
        );
      })}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={fields.length >= 25}
        onClick={() => update({ fields: [...fields, { name: "", value: "" }] })}
      >
        <Plus size={14} />
        {ja ? "フィールド" : "Field"}
      </Button>
    </div>
  );
}

function Details({ ja, e, update }: Part) {
  const field = (
    label: string,
    value: string | undefined,
    change: (s: string | undefined) => void,
    maxLength = 2048,
  ) => (
    <label>
      {label}
      <input maxLength={maxLength} value={value ?? ""} onChange={(ev) => change(ev.target.value || undefined)} />
    </label>
  );
  return (
    <details>
      <summary className="cursor-pointer py-2 font-medium">
        {ja ? "投稿者・画像・フッター" : "Author, images & footer"}
      </summary>
      <div className="space-y-3">
        {field(
          ja ? "投稿者" : "Author",
          e.author?.name,
          (name) => update({ author: name ? { ...e.author, name } : undefined }),
          256,
        )}
        {e.author && (
          <>
            {field("Author URL", e.author.url, (url) => update({ author: { ...e.author!, url } }))}
            {field(ja ? "アイコンURL" : "Icon URL", e.author.icon_url, (icon_url) =>
              update({ author: { ...e.author!, icon_url } }),
            )}
          </>
        )}
        {field(ja ? "サムネイルURL" : "Thumbnail URL", e.thumbnail?.url, (url) =>
          update({ thumbnail: url ? { url } : undefined }),
        )}
        {field(ja ? "画像URL" : "Image URL", e.image?.url, (url) => update({ image: url ? { url } : undefined }))}
        {field(
          ja ? "フッター" : "Footer",
          e.footer?.text,
          (text) => update({ footer: text ? { ...e.footer, text } : undefined }),
          2048,
        )}
        {e.footer &&
          field(ja ? "フッターアイコンURL" : "Footer icon URL", e.footer.icon_url, (icon_url) =>
            update({ footer: { ...e.footer!, icon_url } }),
          )}
        <label>
          {ja ? "タイムスタンプ" : "Timestamp"}
          <input
            type="datetime-local"
            value={localTime(e.timestamp ?? "")}
            onChange={(ev) =>
              update({ timestamp: ev.target.value ? new Date(ev.target.value).toISOString() : undefined })
            }
          />
        </label>
      </div>
    </details>
  );
}

export function Embeds({ ja, value, patch }: Editor) {
  const list = value.embeds ?? [];
  return (
    <div className="space-y-4">
      {list.map((e, i) => {
        const update = (v: Partial<RichEmbed>) =>
          patch({ embeds: list.map((item, j) => (j === i ? { ...item, ...v } : item)) });
        return (
          <div key={i} className="space-y-3 rounded-lg border border-border bg-surface p-4">
            <div className="flex justify-between items-center">
              <strong>Embed {i + 1}</strong>
              <Order
                {...{ ja, index: i, count: list.length }}
                move={(d) => patch({ embeds: order(list, i, d) })}
                remove={() => patch({ embeds: list.filter((_, j) => j !== i) })}
              />
            </div>
            <label>
              {ja ? "タイトル" : "Title"}
              <input
                value={e.title ?? ""}
                maxLength={256}
                onChange={(ev) => update({ title: ev.target.value || undefined })}
              />
            </label>
            <label>
              {ja ? "タイトルURL" : "Title URL"}
              <input
                type="url"
                placeholder="https://"
                value={e.url ?? ""}
                onChange={(ev) => update({ url: ev.target.value || undefined })}
              />
            </label>
            <MessageText
              label={ja ? "説明" : "Description"}
              limit={4096}
              value={e.description ?? ""}
              change={(description) => update({ description: description || undefined })}
            />
            <div className="flex items-center gap-3">
              <span>{ja ? "色" : "Color"}</span>
              <input
                type="color"
                aria-label={ja ? "色" : "Color"}
                value={e.color ?? "#888888"}
                onChange={(ev) => update({ color: ev.target.value })}
              />
              <input
                aria-label="HEX"
                className="!w-28"
                maxLength={7}
                value={e.color ?? ""}
                placeholder="#888888"
                onChange={(ev) => update({ color: ev.target.value || undefined })}
              />
            </div>
            <Fields {...{ ja, e, update }} />
            <Details {...{ ja, e, update }} />
          </div>
        );
      })}
      <div className="flex justify-between items-center flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={list.length >= 10}
          onClick={() => patch({ embeds: [...list, {}] })}
        >
          <Plus size={14} />
          {ja ? "Embedを追加" : "Add embed"}
        </Button>
        {!!list.length && <small>{embedLength(list)} / 6000</small>}
      </div>
    </div>
  );
}
