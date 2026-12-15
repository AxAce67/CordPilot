import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGS } from "../src/i18n";

const root = new URL("../../../apps/web/src/docs/", import.meta.url);
const pages = (lang: string) => readdirSync(new URL(`${lang}/`, root)).sort();

/** Everything a page must share with its translations: heading ids, code, directives and link targets. */
const skeleton = (lang: string, page: string) => {
  const text = readFileSync(new URL(`${lang}/${page}`, root), "utf8");
  return {
    headings: [...text.matchAll(/^(#+) .*?(\{#[\w-]+\})?$/gm)].map(([, level, id]) => `${level}${id ?? ""}`),
    directives: text.match(/^:::.*$/gm),
    code: text.match(/^```[^]*?^```/gm)?.length,
    links: [...text.matchAll(/\]\(([^)]+)\)/g)].map(([, url]) => url).sort(),
  };
};

describe.each(LANGS.filter((lang) => lang !== "en"))("documentation in %s", (lang) => {
  it("has the same pages, sections and links as English", () => {
    expect(pages(lang)).toEqual(pages("en"));
    for (const page of pages("en")) expect(skeleton(lang, page), page).toEqual(skeleton("en", page));
  });
});
