import { AsyncLocalStorage } from "node:async_hooks";
import es from "./locales/es";
import fr from "./locales/fr";
import ja, { type Key, type Messages } from "./locales/ja";
import ko from "./locales/ko";
import pt from "./locales/pt";
import zhCN from "./locales/zh-CN";
import zhTW from "./locales/zh-TW";
import { fill, matchLang, type Lang, type Vars } from "./languages";

export { isLang, LANGS, LANG_NAMES, matchLang, type Lang } from "./languages";
export type { Key };

const CATALOGS: Record<Exclude<Lang, "en">, Messages> = { ja, "zh-CN": zhCN, "zh-TW": zhTW, ko, es, fr, pt };

/** A text in a given language, for messages many people read. */
export const translate = (lang: Lang, key: Key, vars?: Vars) =>
  fill(lang === "en" ? key : (CATALOGS[lang][key] ?? key), vars);

const current = new AsyncLocalStorage<Lang>();
const systemLang = matchLang(process.env.CORDPILOT_LANG ?? process.env.LANG) ?? "en";

export const currentLang = () => current.getStore() ?? systemLang;
export const withLang = <R>(lang: Lang, run: () => R): R => current.run(lang, run);

/** A text in the language of the person being served, as set by `withLang`. */
export const t = (key: Key, vars?: Vars) => translate(currentLang(), key, vars);

// Discord has its own codes for some languages.
const DISCORD_LOCALES = {
  ja: ["ja"],
  "zh-CN": ["zh-CN"],
  "zh-TW": ["zh-TW"],
  ko: ["ko"],
  es: ["es-ES", "es-419"],
  fr: ["fr"],
  pt: ["pt-BR"],
} as const satisfies Record<Exclude<Lang, "en">, readonly string[]>;

/** Description translations for a slash command. */
export const localizations = (key: Key) =>
  Object.fromEntries(
    Object.entries(DISCORD_LOCALES).flatMap(([lang, codes]) =>
      codes.map((code) => [code, translate(lang as Lang, key)]),
    ),
  );
