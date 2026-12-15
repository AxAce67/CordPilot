import { ArrowLeft, ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Clients } from "../components/Clients";
import { CodeBlock } from "../components/code";
import { GITHUB, Page, useConfig } from "../components/layout";
import { headings, Markdown, parse, title } from "../components/Markdown";
import { useI18n, type Lang } from "../i18n";
import { NotFound } from "./NotFound";

const GROUPS = [
  ["start", ["overview", "getting-started", "clients"]],
  [
    "guides",
    [
      "approval-modes",
      "server-structure",
      "members",
      "messages",
      "tickets",
      "community",
      "events",
      "security",
      "logs",
      "stats",
      "automation",
      "backups",
      "dashboard",
    ],
  ],
  ["reference", ["tools", "server-spec", "permissions"]],
  ["more", ["self-hosting", "troubleshooting"]],
] as const;
const ORDER: string[] = GROUPS.flatMap(([, pages]) => pages);

const sources = import.meta.glob<string>("../docs/*/*.md", { query: "?raw", import: "default", eager: true });
const source = (lang: Lang, slug: string) => sources[`../docs/${lang}/${slug}.md`];
const pageTitle = (lang: Lang, slug: string) => /^# (.+)$/m.exec(source(lang, slug) ?? "")?.[1] ?? slug;

function useCurrentSection(ids: string[]) {
  const [current, setCurrent] = useState("");
  useEffect(() => {
    const onScroll = () => {
      let at = "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < 200) at = id;
      }
      setCurrent(at);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, [ids]);
  return current;
}

function SearchBox({ lang, go }: { lang: Lang; go: (slug: string, id?: string) => void }) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const index = useMemo(
    () =>
      ORDER.flatMap((slug) =>
        headings(parse(source(lang, slug) ?? ""))
          .map((h) => ({ slug, ...h }))
          .concat({ slug, id: "", text: pageTitle(lang, slug), level: 2 }),
      ),
    [lang],
  );
  const query = q.trim().toLowerCase();
  const hits = query
    ? index
        .filter((h) => (h.id ? h.text : source(lang, h.slug)!).toLowerCase().includes(query))
        .sort((a, b) => +!a.id - +!b.id)
        .slice(0, 8)
    : [];
  return (
    <div className="docs-search">
      <Search size={15} />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("docs.search")}
        aria-label={t("docs.search")}
      />
      {query && (
        <ul>
          {hits.length ? (
            hits.map((h) => (
              <li key={h.slug + h.id}>
                <button
                  onClick={() => {
                    setQ("");
                    go(h.slug, h.id);
                  }}
                >
                  <span>{h.text}</span>
                  {h.id && <small>{pageTitle(lang, h.slug)}</small>}
                </button>
              </li>
            ))
          ) : (
            <li className="docs-search-empty">{t("docs.noResults")}</li>
          )}
        </ul>
      )}
    </div>
  );
}

export function Docs() {
  const { t, lang } = useI18n();
  const { slug = ORDER[0]! } = useParams();
  const navigate = useNavigate();
  const config = useConfig();
  const mcp = config?.mcpUrl ?? `${location.origin}/mcp`;
  const raw = source(lang, slug);
  const blocks = useMemo(
    () => (raw ? parse(raw.replaceAll("{{mcp}}", mcp).replaceAll("{{origin}}", location.origin)) : []),
    [raw, mcp],
  );
  const toc = useMemo(() => headings(blocks).filter((h) => h.level === 2), [blocks]);
  const ids = useMemo(() => toc.map((h) => h.id), [toc]);
  const current = useCurrentSection(ids);
  const name = title(blocks);

  useEffect(() => {
    if (name) document.title = `${name} · CordPilot`;
    return () => {
      document.title = "CordPilot";
    };
  }, [name]);

  if (!raw) return <NotFound />;

  const href = (s: string) => (s === ORDER[0] ? "/docs" : `/docs/${s}`);
  const go = (s: string, id?: string) => navigate(href(s) + (id ? `#${id}` : ""));
  const at = ORDER.indexOf(slug);
  const prev = ORDER[at - 1];
  const next = ORDER[at + 1];
  const group = GROUPS.find(([, pages]) => (pages as readonly string[]).includes(slug))![0];

  return (
    <Page>
      <div className="docs-layout">
        <aside className="docs-side">
          <nav>
            <SearchBox lang={lang} go={go} />
            {GROUPS.map(([key, pages]) => (
              <div key={key}>
                <p className="docs-label">{t(`docs.group.${key}`)}</p>
                <ul>
                  {pages.map((p) => (
                    <li key={p}>
                      <Link to={href(p)} aria-current={p === slug ? "page" : undefined}>
                        {pageTitle(lang, p)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        <article className="min-w-0">
          <div className="docs-mobile-nav">
            <select value={slug} onChange={(e) => go(e.target.value)} aria-label={t("nav.docs")}>
              {GROUPS.map(([key, pages]) => (
                <optgroup key={key} label={t(`docs.group.${key}`)}>
                  {pages.map((p) => (
                    <option key={p} value={p}>
                      {pageTitle(lang, p)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <p className="font-mono text-[12px] text-muted">{t(`docs.group.${group}`)}</p>
          <h1 className="mt-2 text-[32px] leading-tight font-semibold tracking-[-0.02em]">{name}</h1>
          <div className="mt-8">
            <Markdown
              blocks={blocks}
              copy={[t("dash.copy"), t("dash.copied")]}
              directives={{
                clients: <Clients url={mcp} />,
                "mcp-url": <CodeBlock code={mcp} copy={t("dash.copy")} copied={t("dash.copied")} />,
              }}
            />
          </div>

          <div className="docs-pager">
            {prev ? (
              <Link to={href(prev)}>
                <small>
                  <ArrowLeft size={14} />
                  {t("docs.prev")}
                </small>
                <span>{pageTitle(lang, prev)}</span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link to={href(next)} className="text-right">
                <small className="justify-end">
                  {t("docs.next")}
                  <ArrowRight size={14} />
                </small>
                <span>{pageTitle(lang, next)}</span>
              </Link>
            )}
          </div>
          <a
            href={`${GITHUB}/edit/main/apps/web/src/docs/${lang}/${slug}.md`}
            className="mt-6 inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-text"
          >
            {t("docs.edit")} <ArrowUpRight size={14} />
          </a>
        </article>

        <aside className="docs-toc">
          {toc.length > 1 && (
            <nav>
              <p className="docs-label">{t("docs.onThisPage")}</p>
              <ul>
                {toc.map((h, i) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} aria-current={current === h.id || (!current && i === 0) ? "true" : undefined}>
                      {h.text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </aside>
      </div>
    </Page>
  );
}
