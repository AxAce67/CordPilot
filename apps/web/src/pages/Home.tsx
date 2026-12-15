import { ArrowRight, Check, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { inviteUrl } from "../api";
import { BotMessage, Buttons, D, DButton, Embed } from "../components/discord";
import { Page, useConfig } from "../components/layout";
import { DiscordIcon } from "../components/ui";
import { useI18n } from "../i18n";
import { HOME } from "./home/content";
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

function Section({ id, label, title, lead, children }: { id?: string; label: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id}>
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        {label && label !== title && <p className="mb-3 text-[13px] font-semibold text-brand">{label}</p>}
        <h2 className="max-w-3xl text-[26px] leading-[1.3] font-bold tracking-tight sm:text-[34px]">
          <Lines text={title} />
        </h2>
        {lead && <p className="mt-4 max-w-2xl text-base leading-[1.8] text-muted">{lead}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

function DiscordFrame({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-5 rounded-lg border border-[#2e2e2a] p-5" style={{ background: D.bg }}>
      {children}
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

  const facts = lang === "ja" ? ["無料", "APIキー不要", "承認してから反映", "あとから取り消せる"] : ["Free", "No API key", "Nothing runs without approval", "Every change can be reverted"];
  return (
    <Page links={links}>
      <section className="hero">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:py-20">
          <div>
            <h1>
              <Lines text={c.hero.title} />
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.85] text-muted">{c.hero.lead}</p>
            <div className="mt-8">{ctas}</div>
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted">
              {facts.map((f) => (
                <li key={f} className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-brand" />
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

      <Section id="examples" label={c.examples.label} title={c.examples.title} lead={c.examples.lead}>
        <Examples content={c.examples} />
      </Section>

      <Section id="tickets" label={c.tickets.label} title={c.tickets.title} lead={c.tickets.lead}>
        <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.25fr]">
          <dl className="divide-y divide-border border-y border-border">
            {c.tickets.points.map((p) => (
              <div key={p.title} className="py-4">
                <dt className="font-bold">{p.title}</dt>
                <dd className="mt-1 text-base leading-[1.75] text-muted">{p.body}</dd>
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

      <Section id="setup" label={c.setup.label} title={c.setup.title} lead={c.setup.lead}>
        <Setup content={c.setup} mcpUrl={config?.mcpUrl ?? FALLBACK_MCP_URL} invite={invite} inviteLabel={c.hero.invite} />
      </Section>

      <Section label={c.capabilities.label} title={c.capabilities.title}>
        <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {c.capabilities.groups.map((g) => (
            <div key={g.title}>
              <h3 className="border-b border-text pb-3 font-bold">{g.title}</h3>
              <ul className="mt-1 divide-y divide-border text-sm leading-[1.7] text-muted">
                {g.items.map((it) => (
                  <li key={it} className="py-2.5">
                    {it}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section label={c.safety.label} title={c.safety.title}>
        <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
          {c.safety.items.map((item) => (
            <div key={item.title} className="bg-surface p-6 sm:p-7">
              <h3 className="font-bold">{item.title}</h3>
              <p className="mt-2 text-[15px] leading-[1.85] text-muted">{item.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="faq" label={c.faq.label} title={c.faq.title}>
        <div className="divide-y divide-border border-y border-border">
          {c.faq.items.map((f) => (
            <details key={f.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <Plus className="size-4 shrink-0 text-muted transition group-open:rotate-45" />
              </summary>
              <p className="pb-5 text-base leading-[1.9] text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <section>
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-16">
          <div>
            <h2 className="text-[28px] font-bold tracking-tight sm:text-[36px]">{c.final.title}</h2>
            <p className="mt-3 text-muted">{c.final.body}</p>
          </div>
          {ctas}
        </div>
      </section>
    </Page>
  );
}
