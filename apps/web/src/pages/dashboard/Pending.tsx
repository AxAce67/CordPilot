import { useI18n } from "../../i18n";

export function Pending() {
  const { t } = useI18n();
  return (
    <div role="status" className="space-y-3 py-3">
      <span className="sr-only">{t("common.loading")}</span>
      {[2, 3, 1].map((n) => (
        <div key={n} className="h-4 rounded bg-surface-2" style={{ width: n * 24 + "%" }} />
      ))}
    </div>
  );
}
