import { ArrowRight, Check, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { inviteUrl } from "../api";
import { BotMessage, Buttons, DButton, Embed } from "../components/discord";
import { Page, useConfig } from "../components/layout";
import { DiscordIcon, Mark } from "../components/ui";
import { BrandMark, type BrandName } from "../components/brands";
import { useI18n } from "../i18n";
import { HOME } from "./home/content";
import { ApprovalDm, CapabilityCards, DashboardMock, DiscordFrame, FlowDiagram } from "./home/Scenes";
import { Setup } from "./home/Setup";
import { HeroDemo } from "./home/HeroDemo";

const CLIENTS: [BrandName, string][] = [
  ["claude", "Claude Code"],
  ["codex", "Codex"],
  ["claude", "Claude"],
  ["openai", "ChatGPT"],
  ["cursor", "Cursor"],
  ["vscode", "VS Code"],
  ["windsurf", "Windsurf"],
  ["gemini", "Gemini CLI"],
];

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

export function Home() {
  const { lang } = useI18n();
  const c = HOME[lang];
  const config = useConfig();
  const invite = config ? inviteUrl(config.discordClientId) : undefined;
  const links = [
    { href: "#features", label: c.nav.features },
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
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:gap-14 lg:pt-24 lg:pb-28">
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
            <HeroDemo chat={c.chat} />
          </div>
        </section>

        <section className="lp-clients">
          <p>{c.clients}</p>
          <ul>
            {CLIENTS.map(([brand, name]) => (
              <li key={name}>
                <BrandMark name={brand} className="size-5" />
                {name}
              </li>
            ))}
          </ul>
        </section>

        <Section title={c.flow.title}>
          <FlowDiagram flow={c.flow} />
        </Section>

        <Section title={c.safety.title}>
          <div className="grid items-center gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
            <ApprovalDm dm={c.safety.dm} demo={c.demo} />
            <dl className="lp-points sm:grid-cols-2">
              {c.safety.items.map((item) => (
                <div key={item.title}>
                  <dt>{item.title}</dt>
                  <dd>{item.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Section>

        <Section id="features" title={c.capabilities.title}>
          <CapabilityCards content={c.capabilities} demo={c.demo} />
        </Section>

        <Section id="tickets" title={c.tickets.title} lead={c.tickets.lead}>
          <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
            <dl className="lp-points sm:grid-cols-2 lg:grid-cols-1">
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

        <Section title={c.dashboard.title} lead={c.dashboard.lead}>
          <DashboardMock mock={c.dashboard.mock} />
          <dl className="lp-points mt-12 md:grid-cols-3">
            {c.dashboard.points.map((p) => (
              <div key={p.title}>
                <dt>{p.title}</dt>
                <dd>{p.body}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title={c.compare.title} lead={c.compare.lead}>
          <div className="lp-compare">
            <table>
              <thead>
                <tr>
                  <th />
                  <th>{c.compare.columns[0]}</th>
                  <th>
                    <span className="flex items-center gap-2">
                      <Mark className="size-5" />
                      {c.compare.columns[1]}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.compare.rows.map(([topic, others, ours]) => (
                  <tr key={topic}>
                    <th scope="row">{topic}</th>
                    <td data-label={c.compare.columns[0]}>{others}</td>
                    <td data-label={c.compare.columns[1]}>
                      <span className="flex items-start gap-2">
                        <Check className="mt-1 size-4 shrink-0 text-ok" />
                        {ours}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="setup" title={c.setup.title} lead={c.setup.lead}>
          <Setup content={c.setup} mcpUrl={config?.mcpUrl ?? FALLBACK_MCP_URL} invite={invite} inviteLabel={c.hero.invite} />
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
