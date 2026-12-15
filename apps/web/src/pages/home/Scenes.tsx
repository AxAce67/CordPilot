import { ArrowRight, Check, ChevronsUpDown, Hash, LayoutGrid, Lock, Send, Shield, Ticket, Users } from "lucide-react";
import type { ReactNode } from "react";
import { BotMessage, Buttons, ChannelSidebar, D, DButton, Embed } from "../../components/discord";
import type { HomeContent } from "./content";

export function DiscordFrame({ children }: { children: ReactNode }) {
  return (
    <div className="lp-discord space-y-5 p-5" style={{ background: D.bg }}>
      {children}
    </div>
  );
}

export function PlanCard({ plan, children }: { plan: HomeContent["flow"]["plan"]; children?: ReactNode }) {
  return (
    <div className="lp-plan">
      <strong>{plan.title}</strong>
      {plan.rows.map((r) => (
        <div key={r.name}>
          <b>{r.sign}</b>
          <span className="text-muted">{r.kind}</span>
          <span className="font-medium">{r.name}</span>
          {r.note && <em>{r.note}</em>}
        </div>
      ))}
      {children}
    </div>
  );
}

export function FlowDiagram({ flow, demo }: { flow: HomeContent["flow"]; demo: HomeContent["demo"] }) {
  const scenes = [
    <div className="lp-term">
      <div className="lp-term-bar">
        <span />
        <span />
        <span />
        <em>{flow.client}</em>
      </div>
      <p>
        <b>&gt;</b> {demo.prompt}
      </p>
      <p className="lp-term-dim">● cordpilot · plan_server_changes</p>
    </div>,
    <PlanCard plan={flow.plan}>
      <span className="lp-plan-go">
        <Check size={12} strokeWidth={3} />
        {demo.dm.approve}
      </span>
    </PlanCard>,
    <div className="w-full overflow-hidden rounded-xl shadow-lg">
      <ChannelSidebar categories={[demo.before[0]!, demo.added]} />
    </div>,
  ];
  return (
    <ol className="lp-flow">
      {flow.steps.map((step, i) => (
        <li key={step.title}>
          <div className="lp-scene">{scenes[i]}</div>
          {i < scenes.length - 1 && (
            <span className="lp-flow-arrow" aria-hidden>
              <ArrowRight size={14} />
            </span>
          )}
          <h3 className="mt-6 text-lg font-semibold">
            <span className="mr-2 font-mono text-sm text-muted">0{i + 1}</span>
            {step.title}
          </h3>
          <p className="mt-2 text-[15.5px] leading-[1.85] text-muted">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function CapabilityCards({ content, demo }: { content: HomeContent["capabilities"]; demo: HomeContent["demo"] }) {
  const s = content.scenes;
  const scenes = [
    <ChannelSidebar categories={[demo.added]} />,
    <BotMessage time="">
      <p>{s.welcome.text}</p>
      <Buttons>
        {s.welcome.roles.map((r) => (
          <DButton key={r}>{r}</DButton>
        ))}
      </Buttons>
    </BotMessage>,
    <BotMessage time="">
      <Embed color="#da373c" title={s.alert.title} description={s.alert.body} />
    </BotMessage>,
    <BotMessage time={s.post.time}>
      <Embed color="#5865f2" title={s.post.title} description={s.post.body} />
    </BotMessage>,
  ];
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {content.groups.map((g, i) => (
        <article key={g.title} className="lp-cap">
          <div className="lp-cap-scene" style={{ background: i === 0 ? D.sidebar : D.bg }} aria-hidden>
            {scenes[i]}
          </div>
          <div className="p-7">
            <h3 className="text-lg font-semibold">{g.title}</h3>
            <ul className="mt-3 grid gap-1.5 text-[15px] leading-[1.75] text-muted">
              {g.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </div>
        </article>
      ))}
    </div>
  );
}

export function ApprovalDm({ dm, demo }: { dm: HomeContent["safety"]["dm"]; demo: HomeContent["demo"] }) {
  return (
    <DiscordFrame>
      <BotMessage time={dm.time}>
        <Embed color="#5865f2" title={dm.title} description={dm.description} fields={dm.fields} />
        <Buttons>
          <DButton style="success">{demo.dm.approve}</DButton>
          <DButton>{demo.dm.decline}</DButton>
        </Buttons>
      </BotMessage>
    </DiscordFrame>
  );
}

const NAV_ICONS = [LayoutGrid, Hash, Users, Shield, Ticket];

export function DashboardMock({ mock, server }: { mock: HomeContent["dashboard"]["mock"]; server: string }) {
  return (
    <div className="lp-dash" aria-hidden>
      <div className="lp-dash-chrome">
        <span />
        <span />
        <span />
        <em>
          <Lock size={10} />
          cordpilot.aki.sh/dashboard
        </em>
      </div>
      <div className="lp-dash-body">
        <div className="lp-dash-side">
          <span className="lp-dash-logo">
            <Send size={12} />
            CordPilot
          </span>
          <span className="lp-dash-server">
            <i>{server[0]}</i>
            <span className="min-w-0 flex-1 truncate">{server}</span>
            <ChevronsUpDown size={12} />
          </span>
          {mock.nav.map((n, i) => {
            const Icon = NAV_ICONS[i]!;
            return (
              <span key={n} className="lp-dash-nav" data-active={i === 0 || undefined}>
                <Icon size={13} />
                {n}
              </span>
            );
          })}
        </div>
        <div className="lp-dash-main">
          <p className="lp-dash-title">{mock.nav[0]}</p>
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
    </div>
  );
}
