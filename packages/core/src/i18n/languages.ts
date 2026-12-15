export const LANGS = ["ja", "en", "zh-CN", "zh-TW", "ko", "es", "fr", "pt"] as const;
export type Lang = (typeof LANGS)[number];
export type Vars = Record<string, unknown>;

export const LANG_NAMES: Record<Lang, string> = {
  ja: "日本語",
  en: "English",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  ko: "한국어",
  es: "Español",
  fr: "Français",
  pt: "Português",
};

export const isLang = (value: unknown): value is Lang => LANGS.some((l) => l === value);

/** The closest supported language for a tag such as "pt-BR" or "zh-Hant-HK". */
export function matchLang(tag: string | null | undefined): Lang | undefined {
  const t = tag?.toLowerCase().replace("_", "-") ?? "";
  if (t.startsWith("zh")) return /-(tw|hk|mo|hant)\b/.test(t) ? "zh-TW" : "zh-CN";
  const base = t.split(/[-.]/)[0];
  return LANGS.find((l) => l === base);
}

export const fill = (text: string, vars: Vars = {}) =>
  text.replace(/\{(\w+)\}/g, (slot, name: string) => String(vars[name] ?? slot));
