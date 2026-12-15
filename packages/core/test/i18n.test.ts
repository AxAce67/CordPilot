import { describe, expect, it } from "vitest";
import { LANGS, matchLang, t, translate, withLang } from "../src/i18n";

const load = (dir: string) =>
  Promise.all(
    LANGS.filter((lang) => lang !== "en").map(async (lang) => {
      const file = (await import(`${dir}/${lang}.ts`)) as { default: Record<string, string> };
      return [lang, file.default] as const;
    }),
  );
const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(([name]) => name).sort();

describe.each([
  ["server", await load("../src/i18n/locales")],
  ["web", await load("../../../apps/web/src/locales")],
])("%s catalogs", (_, catalogs) => {
  const keys = Object.keys(catalogs.find(([lang]) => lang === "ja")![1]);

  it.each(catalogs)("%s translates every text and keeps its placeholders", (_lang, messages) => {
    expect(Object.keys(messages)).toEqual(keys);
    const broken = keys.filter(
      (key) => !messages[key] || String(placeholders(messages[key])) !== String(placeholders(key)),
    );
    expect(broken).toEqual([]);
  });
});

describe("language of a reply", () => {
  it("follows withLang", async () => {
    expect(withLang("fr", () => t("Done."))).toBe("C'est fait.");
    expect(
      await withLang("ko", async () => {
        await Promise.resolve();
        return t("Done.");
      }),
    ).toBe("완료했습니다.");
    expect(translate("en", "Opened {time}", { time: "now" })).toBe("Opened now");
  });

  it("matches locales to supported languages", () => {
    expect(["pt-BR", "zh-Hant-HK", "zh", "es-419", "en-GB", "de"].map(matchLang)).toEqual([
      "pt",
      "zh-TW",
      "zh-CN",
      "es",
      "en",
      undefined,
    ]);
  });
});
