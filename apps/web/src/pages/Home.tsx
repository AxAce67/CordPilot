import {
  ArrowRight,
  CalendarClock,
  Check,
  Eye,
  Hash,
  History,
  ListChecks,
  MessageSquareText,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  UserCheck,
  UserRound,
  Users,
} from "lucide-react";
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

function Section({
  id,
  label,
  title,
  lead,
  band = false,
  children,
}: {
  id?: string;
  label: string;
  title: string;
  lead?: string;
  band?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={band ? "lp-band" : undefined}>
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        {label && label !== title && <p className="lp-label">{label}</p>}
        <h2 className="lp-title">
          <Lines text={title} />
        </h2>
        {lead && <p className="mt-4 max-w-2xl text-base leading-[1.8] text-muted">{lead}</p>}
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

const flowIcons = [MessageSquareText, ListChecks, Undo2];
const pointIcons = [Sparkles, UserRound, History];
const capabilityIcons = [Hash, Users, ShieldCheck, CalendarClock];
const safetyIcons = [UserCheck, SlidersHorizontal, Eye, ShieldAlert];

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

  const ctas = (dark = false) => (
    <div className="flex flex-wrap items-center gap-3">
      <a href={invite ?? "#setup"} className={"action" + (dark ? " inverted" : "")}>
        {invite && <DiscordIcon className="size-5" />}
        {invite ? c.hero.invite : c.nav.setup}
        {!invite && <ArrowRight size={18} />}
      </a>
      <Link to="/dashboard" className={"action subtle" + (dark ? " on-dark" : "")}>
        {c.hero.dashboard}
      </Link>
    </div>
  );

  const facts = lang === "ja" ? ["無料", "APIキー不要", "承認してから反映", "あとから取り消せる"] : ["Free", "No API key", "Nothing runs without approval", "Every change can be reverted"];
  return (
    <Page links={links}>
      <section className="hero">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-14 pb-16 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:pt-20 lg:pb-24">
          <div>
            <p className="lp-chip">{lang === "ja" ? "Claude Code・Codex・Claudeアプリに対応" : "Works with Claude Code, Codex and the Claude app"}</p>
            <h1 className="mt-5">
              <Lines text={c.hero.title} />
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.85] text-muted">{c.hero.lead}</p>
            <div className="mt-8">{ctas()}</div>
            <ul className="mt-8 flex flex-wrap gap-2">
              {facts.map((f) => (
                <li key={f} className="lp-fact">
                  <Check className="size-3.5 text-ok" />
                  {f}
                </li>
              ))}
            </ul>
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

      <Section label={c.flow.label} title={c.flow.title}>
        <ol className="lp-flow">
          {c.flow.steps.map((step, i) => {
            const Icon = flowIcons[i]!;
            return (
              <li key={step.title} className="lp-card">
                <div className="flex items-center justify-between">
                  <span className="lp-icon">
                    <Icon size={18} />
                  </span>
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                </div>
                <h3 className="mt-5 font-semibold">{step.title}</h3>
                <p className="mt-2 text-[15px] leading-[1.8] text-muted">{step.body}</p>
              </li>
            );
          })}
        </ol>
      </Section>

      <Section id="examples" band label={c.examples.label} title={c.examples.title} lead={c.examples.lead}>
        <Examples content={c.examples} />
      </Section>

      <Section label={c.dashboard.label} title={c.dashboard.title} lead={c.dashboard.lead}>
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.35fr]">
          <ul className="grid gap-3">
            {c.dashboard.points.map((p, i) => {
              const Icon = pointIcons[i]!;
              return (
                <li key={p.title} className="lp-card flex gap-4">
                  <span className="lp-icon">
                    <Icon size={18} />
                  </span>
                  <span>
                    <strong className="block font-semibold">{p.title}</strong>
                    <span className="mt-1 block text-[15px] leading-[1.75] text-muted">{p.body}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <DashboardMock mock={c.dashboard.mock} />
        </div>
      </Section>

      <Section id="tickets" band label={c.tickets.label} title={c.tickets.title} lead={c.tickets.lead}>
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.2fr]">
          <dl className="grid gap-3 sm:grid-cols-2">
            {c.tickets.points.map((p, i) => (
              <div key={p.title} className={"lp-card" + (i === c.tickets.points.length - 1 && i % 2 === 0 ? " sm:col-span-2" : "")}>
                <dt className="font-semibold">{p.title}</dt>
                <dd className="mt-1.5 text-[15px] leading-[1.75] text-muted">{p.body}</dd>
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

      <Section label={c.capabilities.label} title={c.capabilities.title}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.capabilities.groups.map((g, i) => {
            const Icon = capabilityIcons[i]!;
            return (
              <div key={g.title} className="lp-card">
                <span className="lp-icon">
                  <Icon size={18} />
                </span>
                <h3 className="mt-4 font-semibold">{g.title}</h3>
                <ul className="mt-3 grid gap-2.5 text-sm leading-[1.6] text-muted">
                  {g.items.map((it) => (
                    <li key={it} className="flex gap-2">
                      <Check className="mt-[3px] size-3.5 shrink-0 text-ok" />
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Section>

      <Section id="setup" band label={c.setup.label} title={c.setup.title} lead={c.setup.lead}>
        <Setup content={c.setup} mcpUrl={config?.mcpUrl ?? FALLBACK_MCP_URL} invite={invite} inviteLabel={c.hero.invite} />
      </Section>

      <Section label={c.safety.label} title={c.safety.title}>
        <div className="grid gap-4 sm:grid-cols-2">
          {c.safety.items.map((item, i) => {
            const Icon = safetyIcons[i]!;
            return (
              <div key={item.title} className="lp-card flex gap-4 sm:p-7">
                <span className="lp-icon">
                  <Icon size={18} />
                </span>
                <div>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-2 text-[15px] leading-[1.85] text-muted">{item.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Section>

      <Section id="faq" band label={c.faq.label} title={c.faq.title}>
        <div className="grid gap-3">
          {c.faq.items.map((f) => (
            <details key={f.q} className="lp-faq group">
              <summary>
                {f.q}
                <Plus className="size-4 shrink-0 text-muted transition group-open:rotate-45" />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <section>
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="lp-final">
            <div>
              <h2 className="text-[28px] font-bold tracking-tight sm:text-[36px]">{c.final.title}</h2>
              <p className="mt-3 opacity-70">{c.final.body}</p>
            </div>
            {ctas(true)}
          </div>
        </div>
      </section>
    </Page>
  );
}
