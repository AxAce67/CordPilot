import { Check, ChevronRight, ChevronsUpDown, Hash, Lock, Search } from "lucide-react";
import type { ReactNode } from "react";
import { BotMessage, Buttons, ChannelSidebar, D, DButton, Embed, type SidebarCategory } from "../../components/discord";
import { Mark } from "../../components/ui";
import { useI18n } from "../../i18n";
import { navGroups, sections, startSteps } from "../dashboard/sections";
import type { HomeContent } from "./content";

export function DiscordFrame({ children }: { children: ReactNode }) {
  return (
    <div className="lp-discord space-y-5 p-5" style={{ background: D.bg }}>
      {children}
    </div>
  );
}

function PlanCard({ plan }: { plan: HomeContent["flow"]["plan"] }) {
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
    </div>
  );
}

function ChannelList({ categories }: { categories: SidebarCategory[] }) {
  return (
    <div className="lp-channels">
      {categories.map((cat) => (
        <div key={cat.name}>
          <p data-added={cat.added || undefined}>{cat.name}</p>
          {cat.channels.map((ch) => (
            <span key={ch.name} data-added={ch.added || undefined}>
              <Hash size={13} />
              {ch.name}
              {ch.locked && <Lock size={11} className="ml-auto opacity-60" />}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function FlowDiagram({ flow, demo }: { flow: HomeContent["flow"]; demo: HomeContent["demo"] }) {
  const scenes = [
    <p className="lp-ask">{demo.prompt}</p>,
    <PlanCard plan={flow.plan} />,
    <ChannelList categories={[demo.before[0]!, demo.added]} />,
  ];
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {flow.steps.map((step, i) => (
        <li key={step.title} className="lp-step">
          <div className="lp-step-visual">{scenes[i]}</div>
          <div className="p-6">
            <h3 className="font-semibold">
              <span className="mr-1.5 text-muted">{i + 1}.</span>
              {step.title}
            </h3>
            <p className="mt-1.5 text-[15px] leading-[1.8] text-muted">{step.body}</p>
          </div>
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

export function DashboardMock({ mock }: { mock: HomeContent["dashboard"]["mock"] }) {
  const ja = useI18n().lang === "ja";
  const letter = Array.from(mock.server)[0];
  return (
    <div className="lp-app" aria-hidden>
      <div className="lp-app-side">
        <span className="lp-app-logo">
          <Mark className="size-6" />
          CordPilot
        </span>
        <span className="lp-app-server">
          <i>{letter}</i>
          <span className="min-w-0 flex-1">
            <small>{ja ? navGroups[0][0] : navGroups[0][1]}</small>
            {mock.server}
          </span>
          <ChevronsUpDown size={14} className="text-muted" />
        </span>
        <span className="lp-app-search">
          <Search size={14} />
          <span className="flex-1 truncate">{mock.search}</span>
          <kbd>⌘K</kbd>
        </span>
        {navGroups.slice(0, 3).map(([j, e, keys]) => (
          <div key={e} className="lp-app-nav">
            <p>{ja ? j : e}</p>
            {keys.map((key) => {
              const [, name, en, Icon] = sections.find((s) => s[0] === key)!;
              return (
                <span key={key} data-active={key === "" || undefined}>
                  <Icon size={15} />
                  {ja ? name : en}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="lp-app-main">
        <div className="flex items-center gap-3">
          <i className="lp-app-letter">{letter}</i>
          <div>
            <p className="text-[22px] font-semibold tracking-tight">{mock.server}</p>
          </div>
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[13px] text-muted">
          {mock.mode}
          <ChevronRight size={13} />
        </p>
        <dl className="lp-app-stats">
          {mock.stats.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <section className="lp-app-start">
          <div className="px-5 pt-4 pb-3">
            <h4>{ja ? "はじめの設定" : "Getting started"}</h4>
            <p>{ja ? `おすすめの順番です。${startSteps.length}個中1個が完了しています。` : `Recommended order. 1 of ${startSteps.length} done.`}</p>
          </div>
          <div className="lp-app-progress" style={{ ["--done" as string]: 1 / startSteps.length }} />
          <ol>
            {startSteps.map(([k, name, en, about, aboutEn], i) => (
              <li key={k} data-done={i === 0 || undefined} data-next={i === 1 || undefined}>
                <span className="lp-app-mark">{i === 0 && <Check size={13} strokeWidth={3} />}</span>
                <span className="min-w-0">
                  <strong>{ja ? name : en}</strong>
                  <small>{ja ? about : aboutEn}</small>
                </span>
                {i > 0 && <span className={i === 1 ? "lp-app-go" : "link"}>{mock.set}</span>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
