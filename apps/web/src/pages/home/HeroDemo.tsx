import { Check, Hash, History, RotateCcw } from "lucide-react";
import { useState } from "react";
import { BotMessage, ChannelSidebar, D, Embed } from "../../components/discord";
import { Button } from "../../components/ui";
import { useI18n } from "../../i18n";
import { Chat } from "./Chat";
import type { HomeContent } from "./content";
import { PlanCard } from "./Scenes";

function DiscordWindow({ demo, applied }: { demo: HomeContent["demo"]; applied: boolean }) {
  const channel = demo.before[1]!.channels[0]!.name;
  return (
    <div className="hero-discord" aria-hidden>
      <div className="hero-discord-bar">
        <span className="hero-discord-server">{demo.discord.server}</span>
        <span className="flex items-center gap-1.5">
          <Hash size={15} className="opacity-60" />
          {channel}
        </span>
      </div>
      <div className="hero-discord-body">
        <ChannelSidebar categories={applied ? [demo.added, ...demo.before] : demo.before} />
        <div className="hero-discord-chat" style={{ background: D.bg }}>
          <div className="flex gap-3 text-sm leading-[1.45]" style={{ color: D.text }}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#e0a640] font-semibold text-[#2b2d31]">
              {demo.discord.member[0]!.toUpperCase()}
            </span>
            <div>
              <p className="font-medium" style={{ color: D.strong }}>
                {demo.discord.member}
              </p>
              <p className="mt-1">{demo.discord.question}</p>
            </div>
          </div>
          {applied && (
            <div className="animate-[appear_.4s_ease-out]">
              <BotMessage time="">
                <Embed color={D.added} description={demo.discord.done} />
              </BotMessage>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function HeroDemo({ demo, plan }: { demo: HomeContent["demo"]; plan: HomeContent["flow"]["plan"] }) {
  const ja = useI18n().lang === "ja";
  const [decision, decide] = useState<"approve" | "decline" | null>(null);
  const [history, showHistory] = useState(false);
  const applied = decision === "approve";
  return (
    <div id="demo" className="hero-stage">
      <DiscordWindow demo={demo} applied={applied} />
      <div className="hero-ai window">
        <div className="window-bar" aria-hidden>
          <span />
          <span />
          <span />
          <em>Claude Code</em>
        </div>
        <Chat prompt={demo.prompt}>
          <div aria-live="polite">
            {decision ? (
              <>
                <p>{applied ? demo.applied : demo.declined}</p>
                {history && (
                  <ul className="my-3 space-y-2 text-sm">
                    {demo.history.map((entry) => (
                      <li key={entry.title} className="flex flex-wrap gap-x-2">
                        <span>{entry.title}</span>
                        <span className={entry.ok ? "text-ok" : "text-muted"}>{entry.status}</span>
                        <span className="ml-auto text-muted">{entry.when}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {applied && (
                    <Button variant="secondary" aria-pressed={history} onClick={() => showHistory(!history)}>
                      <History size={16} />
                      {ja ? "操作履歴" : "History"}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => {
                      decide(null);
                      showHistory(false);
                    }}
                  >
                    <RotateCcw size={15} />
                    {demo.reset}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p>{demo.reply}</p>
                <div className="mt-3">
                  <PlanCard plan={plan} />
                </div>
                <div className="mt-4 flex gap-2">
                  <Button onClick={() => decide("approve")}>
                    <Check size={16} />
                    {demo.dm.approve}
                  </Button>
                  <Button variant="secondary" onClick={() => decide("decline")}>
                    {demo.dm.decline}
                  </Button>
                </div>
              </>
            )}
          </div>
        </Chat>
        <p className="mt-4 text-[13px] text-muted sm:ml-9">{ja ? "操作デモです。実際のサーバーには反映されません。" : "Demo only. No changes are made to your server."}</p>
      </div>
    </div>
  );
}
