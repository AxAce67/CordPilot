import { use, useEffect } from "react";
import { Link } from "react-router";
import { GITHUB, Page } from "../components/layout";
import { translated, useI18n } from "../i18n";
import { CONTACT, type LegalText } from "../legal/types";

const UPDATED = "2026-12-16";
const load = translated(import.meta.glob<{ default: LegalText }>(["../legal/*.ts", "!../legal/types.ts"]));

export function Legal({ policy }: { policy: "terms" | "privacy" }) {
  const { t } = useI18n();
  const text = use(load(t.lang));
  const doc = text[policy];
  const other = policy === "terms" ? "privacy" : "terms";
  useEffect(() => {
    document.title = `${doc.title} · CordPilot`;
    return () => {
      document.title = "CordPilot";
    };
  }, [doc.title]);
  return (
    <Page>
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <aside className="max-lg:hidden">
          <nav className="legal-nav">
            {(["terms", "privacy"] as const).map((p) => (
              <Link key={p} to={`/${p}`} aria-current={p === policy ? "page" : undefined}>
                {text[p].title}
              </Link>
            ))}
          </nav>
        </aside>
        <article className="max-w-[720px] min-w-0">
          <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.02em]">{doc.title}</h1>
          <p className="mt-2 text-[13px] text-muted">{t("Last updated: {date}", { date: UPDATED })}</p>
          <p className="mt-6 text-[15px] leading-relaxed">{doc.lead}</p>
          <ol className="mt-10 space-y-9">
            {doc.sections.map((s, i) => (
              <li key={s.title}>
                <h2 className="text-[16px] font-semibold">
                  <span className="mr-2 text-muted">{i + 1}.</span>
                  {s.title}
                </h2>
                <div className="mt-2.5 space-y-2.5 text-[14px] leading-relaxed text-text/85">
                  {s.body.map((p, k) =>
                    Array.isArray(p) ? (
                      <ul key={k} className="list-disc space-y-1.5 pl-5 marker:text-muted">
                        {p.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    ) : p === CONTACT ? (
                      <p key={k}>
                        {text.contact[0]}
                        <a href={`${GITHUB}/issues`} className="md-link">
                          GitHub Issues
                        </a>
                        {text.contact[1]}
                      </p>
                    ) : (
                      <p key={k}>{p}</p>
                    ),
                  )}
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-12 border-t border-border pt-5 text-[13px]">
            <Link to={`/${other}`} className="md-link">
              {text[other].title}
            </Link>
          </p>
        </article>
      </div>
    </Page>
  );
}
