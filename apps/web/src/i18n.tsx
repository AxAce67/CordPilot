import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { en } from "./locales/en";
import { ja, type Messages } from "./locales/ja";

export type Lang = "ja" | "en";
type Key = keyof Messages;

const MESSAGES: Record<Lang, Messages> = { ja, en };
const STORAGE_KEY = "cordpilot.lang";

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "ja" || saved === "en") return saved;
  } catch {}
  return navigator.language.startsWith("ja") ? "ja" : "en";
}

const I18n = createContext<{
  operationLabel: (key: string) => string;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key, vars?: Record<string, string>) => string;
} | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
  };
  const t = (key: Key, vars: Record<string, string> = {}) =>
    MESSAGES[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
  const operationLabel = (key: string) => MESSAGES[lang][("operations." + key) as Key] ?? key;
  return <I18n.Provider value={{ operationLabel, lang, setLang, t }}>{children}</I18n.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18n);
  if (!ctx) throw new Error("useI18n outside I18nProvider");
  return ctx;
}
