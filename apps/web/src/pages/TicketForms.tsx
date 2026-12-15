import type { TicketSettings } from "../api";
import { Button } from "../components/ui";
import { useI18n } from "../i18n";

type Kind = TicketSettings["types"][number];
export function Questions({ type, save }: { type: Kind; save: (patch: Partial<Kind>) => void }) {
  const { t } = useI18n();
  const form = type.form ?? [];
  const update = (i: number, patch: Partial<(typeof form)[number]>) =>
    save({ form: form.map((q, n) => (n === i ? { ...q, ...patch } : q)) });
  return (
    <div className="manage space-y-4">
      {form.map((q, i) => (
        <fieldset key={i} className="space-y-2 border-l-2 border-border pl-3">
          <label>
            {t("Question")} {i + 1}
            <input required maxLength={45} value={q.label} onChange={(e) => update(i, { label: e.target.value })} />
          </label>
          <select
            value={q.style ?? "short"}
            aria-label={t("Answer format")}
            onChange={(e) => update(i, { style: e.target.value === "short" ? "short" : "paragraph" })}
          >
            <option value="short">{t("Short")}</option>
            <option value="paragraph">{t("Paragraph")}</option>
          </select>
          <label>
            {t("Placeholder")}
            <input
              maxLength={100}
              value={q.placeholder ?? ""}
              onChange={(e) => update(i, { placeholder: e.target.value || undefined })}
            />
          </label>
          <label>
            {t("Character limit")}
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
            {t("Required")}
          </label>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => save({ form: form.filter((_, n) => n !== i) })}
          >
            {t("Remove question")}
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
        {t("Add question")}
      </Button>
    </div>
  );
}
