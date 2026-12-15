import { createContext, startTransition, use, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { fill, isLang, matchLang, type Lang, type Vars } from "../../../packages/core/src/i18n/languages";
import { api } from "./api";
import type { Key, Messages } from "./locales/ja";

export type { Key, Lang };
export type T = ((key: Key, vars?: Vars) => string) & { lang: Lang };

const STORAGE_KEY = "cordpilot.lang";
const loaded: Partial<Record<Lang, Messages>> = {};

/** One file per language, each loaded on first use and kept, so it can be passed to React's `use`. */
export function translated<M>(files: Record<string, () => Promise<{ default: M }>>) {
  const loads: Partial<Record<Lang, Promise<M>>> = {};
  return (lang: Lang) => {
    const path = Object.keys(files).find((p) => p.split(/[/.]/).includes(lang))!;
    return (loads[lang] ??= files[path]!().then(
      (m) => m.default,
      (error) => {
        delete loads[lang];
        throw error;
      },
    ));
  };
}
const load = translated(import.meta.glob<{ default: Messages }>("./locales/*.ts"));

// English is the key itself, so it has no catalog.
export async function loadLang(lang: Lang) {
  if (lang !== "en") loaded[lang] = await load(lang);
}

export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {}
  return navigator.languages.map(matchLang).find((l) => l !== undefined) ?? "en";
}

function translator(lang: Lang): T {
  const messages = loaded[lang];
  return Object.assign((key: Key, vars?: Vars) => fill(messages?.[key] ?? key, vars), { lang });
}

const I18n = createContext<{
  t: T;
  setLang: (lang: Lang) => void;
  adopt: (saved: Lang | null) => void;
} | null>(null);

export function I18nProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [t, set] = useState<T>(() => translator(initial));
  const chosen = useRef(false);
  useEffect(() => {
    document.documentElement.lang = t.lang;
  }, [t]);
  const show = async (lang: Lang) => {
    await loadLang(lang);
    startTransition(() => set(() => translator(lang)));
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {}
  };
  const save = (lang: Lang) => void api.saveLang(lang).catch(() => {});
  const setLang = (lang: Lang) => {
    chosen.current = true;
    show(lang).then(
      () => save(lang),
      () => {},
    );
  };
  // The bot and the AI connection answer in the saved language, so the dashboard follows it too.
  const adopt = (saved: Lang | null) => {
    if (chosen.current) return;
    if (!saved) save(t.lang);
    else if (saved !== t.lang) show(saved).catch(() => {});
  };
  return <I18n.Provider value={{ t, setLang, adopt }}>{children}</I18n.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18n);
  if (!ctx) throw new Error("useI18n outside I18nProvider");
  return ctx;
}

/** Texts in another language than the page, such as the one tickets use. */
export function useCatalog(lang: Lang): T {
  if (lang !== "en") loaded[lang] ??= use(load(lang));
  return translator(lang);
}

/** The label of a value from the API, or the value itself when it has no label yet. */
export const lookup = (t: T, labels: Record<string, Key>, value: string) => (labels[value] ? t(labels[value]) : value);

/** Short weekday names, Sunday first. */
export const weekdays = (lang: Lang) =>
  Array.from({ length: 7 }, (_, day) =>
    new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(Date.UTC(2023, 0, 1 + day)),
  );
