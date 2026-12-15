import type { TicketSettings } from "../api";
import { Button } from "../components/ui";
import { useI18n } from "../i18n";

type Kind = TicketSettings["types"][number];
export function Questions({ type, save }: { type: Kind; save: (patch: Partial<Kind>) => void }) {
  const ja = useI18n().lang === "ja";
  const form = type.form ?? [];
  const update = (i: number, patch: Partial<(typeof form)[number]>) =>
    save({ form: form.map((q, n) => (n === i ? { ...q, ...patch } : q)) });
  return (
    <div className="manage space-y-4">
      {form.map((q, i) => (
        <fieldset key={i} className="space-y-2 border-l-2 border-border pl-3">
          <label>
            {ja ? "質問" : "Question"} {i + 1}
            <input required maxLength={45} value={q.label} onChange={(e) => update(i, { label: e.target.value })} />
          </label>
          <select
            value={q.style ?? "short"}
            aria-label={ja ? "回答形式" : "Answer format"}
            onChange={(e) => update(i, { style: e.target.value === "short" ? "short" : "paragraph" })}
          >
            <option value="short">{ja ? "一行" : "Short"}</option>
            <option value="paragraph">{ja ? "複数行" : "Paragraph"}</option>
          </select>
          <label>
            {ja ? "入力例" : "Placeholder"}
            <input
              maxLength={100}
              value={q.placeholder ?? ""}
              onChange={(e) => update(i, { placeholder: e.target.value || undefined })}
            />
          </label>
          <label>
            {ja ? "文字数の上限" : "Character limit"}
            <input
              type="number"
              min={1}
              max={4000}
              value={q.maxLength ?? ""}
              onChange={(e) => update(i, { maxLength: Number(e.target.value) || undefined })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={q.required ?? true}
              onChange={(e) => update(i, { required: e.target.checked })}
            />
            {ja ? "必須" : "Required"}
          </label>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => save({ form: form.filter((_, n) => n !== i) })}
          >
            {ja ? "質問を削除" : "Remove question"}
          </Button>
        </fieldset>
      ))}
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={form.length >= 5}
        onClick={() => save({ form: [...form, { label: "" }] })}
      >
        {ja ? "質問を追加" : "Add question"}
      </Button>
    </div>
  );
}
