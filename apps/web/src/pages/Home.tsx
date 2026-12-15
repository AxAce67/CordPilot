import { ArrowRight, Check, Plus, Send } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { inviteUrl } from "../api";
import { BotMessage, Buttons, D, DButton, Embed } from "../components/discord";
import { Page, useConfig } from "../components/layout";
import { DiscordIcon } from "../components/ui";
import { useI18n } from "../i18n";
import { HOME, type HomeContent } from "./home/content";
import { Examples } from "./home/Examples";
import { Setup } from "./home/Setup";
import { HeroDemo } from "./home/HeroDemo";

const FALLBACK_MCP_URL = "https://cordpilot.aki.sh/mcp";

function Lines({ text }: { text: string }) {
  return text.split("\n").map((line, i) => (
    <span key={i} className="block">
      {line}
    </span>
  ));
}

function Section({ id, title, lead, children }: { id?: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} className="lp-section">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 className="lp-title">
          <Lines text={title} />
        </h2>
        {lead && <p className="lp-lead">{lead}</p>}
        <div className="mt-10 sm:mt-12">{children}</div>
      </div>
    </section>
  );
}

function DiscordFrame({ children }: { children: ReactNode }) {
  return (
    <div className="lp-discord space-y-5 p-5" style={{ background: D.bg }}>
      {children}
    </div>
  );
}

function DashboardMock({ mock }: { mock: HomeContent["dashboard"]["mock"] }) {
  return (
    <div className="lp-dash" aria-hidden>
      <div className="lp-dash-side">
        <span className="lp-dash-logo">
          <Send size={12} />
          CordPilot
        </span>
        {mock.nav.map((n, i) => (
          <span key={n} data-active={i === 0 || undefined}>
            {n}
          </span>
        ))}
      </div>
      <div className="lp-dash-main">
        <div className="lp-dash-card">
          <strong>{mock.heading}</strong>
          <small>{mock.start}</small>
          <div className="lp-dash-progress" />
          {mock.steps.map((t, i) => (
            <div key={t} className="lp-dash-step" data-done={i === 0 || undefined} data-next={i === 1 || undefined}>
              <span className="lp-dash-mark">{i === 0 && <Check size={10} strokeWidth={3} />}</span>
              <span className="min-w-0 flex-1 truncate">{t}</span>
              {i === 1 && <span className="lp-dash-go">{mock.set}</span>}
            </div>
          ))}
        </div>
        <div className="lp-dash-features">
          {mock.features.map(([name, state], i) => (
            <div key={name}>
              <span>{name}</span>
              <em data-on={i !== 1 || undefined}>{state}</em>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Home() {
  const { lang } = useI18n();
  const c = HOME[lang];
  const config = useConfig();
  const invite = config ? inviteUrl(config.discordClientId) : undefined;
  const links = [
    { href: "#examples", label: c.nav.examples },
    { href: "#tickets", label: c.nav.tickets },
    { href: "#setup", label: c.nav.setup },
    { href: "#faq", label: c.nav.faq },
  ];

  const ctas = (
    <div className="flex flex-wrap items-center gap-3">
      <a href={invite ?? "#setup"} className="action">
        {invite && <DiscordIcon className="size-5" />}
        {invite ? c.hero.invite : c.nav.setup}
        {!invite && <ArrowRight size={18} />}
      </a>
      <Link to="/dashboard" className="action subtle">
        {c.hero.dashboard}
      </Link>
    </div>
  );

  return (
    <div className="lp">
      <Page links={links}>
        <section className="hero">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:pt-24 lg:pb-28">
            <div>
              <h1>
                <Lines text={c.hero.title} />
              </h1>
              <p className="lp-lead mt-6">{c.hero.lead}</p>
              <div className="mt-9">{ctas}</div>
              <p className="mt-6 text-sm text-muted">
                {lang === "ja" ? "無料・APIキー不要。Claude Code、Codex、Claudeアプリで使えます。" : "Free, no API key. Works with Claude Code, Codex and the Claude app."}
              </p>
            </div>
            <div className="window">
              <div className="window-bar" aria-hidden>
                <span />
                <span />
                <span />
              </div>
              <HeroDemo demo={c.demo} />
            </div>
          </div>
        </section>

        <Section title={c.flow.title}>
          <ol className="lp-grid sm:grid-cols-3">
            {c.flow.steps.map((step, i) => (
              <li key={step.title}>
                <span className="font-mono text-sm text-muted">0{i + 1}</span>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2">{step.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="examples" title={c.examples.title} lead={c.examples.lead}>
          <Examples content={c.examples} />
        </Section>

        <Section title={c.dashboard.title} lead={c.dashboard.lead}>
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
            <dl className="lp-list">
              {c.dashboard.points.map((p) => (
                <div key={p.title}>
                  <dt>{p.title}</dt>
                  <dd>{p.body}</dd>
                </div>
              ))}
            </dl>
            <DashboardMock mock={c.dashboard.mock} />
          </div>
        </Section>

        <Section id="tickets" title={c.tickets.title} lead={c.tickets.lead}>
          <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
            <dl className="lp-list">
              {c.tickets.points.map((p) => (
                <div key={p.title}>
                  <dt>{p.title}</dt>
                  <dd>{p.body}</dd>
                </div>
              ))}
            </dl>
            <DiscordFrame>
              <BotMessage time={c.tickets.panel.time}>
                <Embed color="#4fd394" title={c.tickets.panel.title} description={c.tickets.panel.description} />
                <Buttons>
                  {c.tickets.panel.buttons.map((b, i) => (
                    <DButton key={b} style={i === 0 ? "primary" : "secondary"}>
                      {b}
                    </DButton>
                  ))}
                </Buttons>
              </BotMessage>
              <div className="border-t border-white/5" />
              <BotMessage time={c.tickets.opened.time}>
                <p>
                  <span className="rounded-[3px] bg-[#5865f2]/30 px-0.5 text-[#c9cdfb]">{c.tickets.opened.mention.split(" ")[0]}</span>{" "}
                  {c.tickets.opened.mention.split(" ").slice(1).join(" ")}
                </p>
                <Embed
                  color="#4fd394"
                  title={c.tickets.opened.title}
                  description={c.tickets.opened.description}
                  fields={c.tickets.opened.fields}
                  footer={c.tickets.opened.footer}
                />
                <Buttons>
                  <DButton style="success">{c.tickets.opened.buttons[0]}</DButton>
                  <DButton>{c.tickets.opened.buttons[1]}</DButton>
                  <DButton style="danger">{c.tickets.opened.buttons[2]}</DButton>
                </Buttons>
              </BotMessage>
            </DiscordFrame>
          </div>
        </Section>

        <Section title={c.capabilities.title}>
          <div className="lp-grid sm:grid-cols-2 lg:grid-cols-4">
            {c.capabilities.groups.map((g) => (
              <div key={g.title}>
                <h3 className="text-lg font-semibold">{g.title}</h3>
                <ul className="mt-4 grid gap-2.5">
                  {g.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>

        <Section id="setup" title={c.setup.title} lead={c.setup.lead}>
          <Setup content={c.setup} mcpUrl={config?.mcpUrl ?? FALLBACK_MCP_URL} invite={invite} inviteLabel={c.hero.invite} />
        </Section>

        <Section title={c.safety.title}>
          <div className="lp-grid sm:grid-cols-2">
            {c.safety.items.map((item) => (
              <div key={item.title}>
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-2">{item.body}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="faq" title={c.faq.title}>
          <div className="lp-faq">
            {c.faq.items.map((f) => (
              <details key={f.q} className="group">
                <summary>
                  {f.q}
                  <Plus className="size-4 shrink-0 text-muted transition group-open:rotate-45" />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        <section className="lp-section">
          <div className="mx-auto grid max-w-6xl justify-items-center px-5 text-center sm:px-8">
            <h2 className="lp-title">{c.final.title}</h2>
            <p className="lp-lead">{c.final.body}</p>
            <div className="mt-9">{ctas}</div>
          </div>
        </section>
      </Page>
    </div>
  );
}
