import { Languages } from "lucide-react";
import { LANG_NAMES, LANGS, type Lang } from "../../../../packages/core/src/i18n/languages";
import { useI18n } from "../i18n";

export const languageOptions = LANGS.map((lang) => (
  <option key={lang} value={lang} lang={lang}>
    {LANG_NAMES[lang]}
  </option>
));

export function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { t, setLang } = useI18n();
  return (
    <label className={compact ? "lang-select lang-compact" : "lang-select"} title={t("Language")}>
      <Languages className="size-4" aria-hidden />
      <select value={t.lang} aria-label={t("Language")} onChange={(e) => setLang(e.target.value as Lang)}>
        {languageOptions}
      </select>
    </label>
  );
}
