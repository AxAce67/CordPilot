import { Check, History, RotateCcw } from "lucide-react";
import { useState } from "react";
import { ChannelSidebar } from "../../components/discord";
import { Button } from "../../components/ui";
import { useI18n } from "../../i18n";
import { Chat } from "./Chat";
import type { HomeContent } from "./content";

export function HeroDemo({ demo }: { demo: HomeContent["demo"] }) {
  const ja = useI18n().lang === "ja";
  const [decision, decide] = useState<"approve" | "decline" | null>(null);
  const [history, showHistory] = useState(false);
  const applied = decision === "approve";
  return (
    <div id="demo" className="demo">
      <Chat prompt={demo.prompt}>
        <div aria-live="polite">
          {decision ? (
            <>
              <p>{applied ? demo.applied : demo.declined}</p>
              {history ? (
                <ul className="my-3 space-y-2 text-sm">
                  {demo.history.map(entry => (
                    <li key={entry.title} className="flex flex-wrap gap-x-2">
                      <span>{entry.title}</span>
                      <span className={entry.ok ? "text-ok" : "text-muted"}>{entry.status}</span>
                      <span className="ml-auto text-muted">{entry.when}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-3 overflow-hidden rounded-lg">
                  <ChannelSidebar categories={applied ? [demo.added] : demo.before} />
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {applied && (
                  <Button variant="secondary" aria-pressed={history} onClick={() => showHistory(!history)}>
                    <History size={16} />{history ? (ja ? "チャンネル" : "Channels") : (ja ? "操作履歴" : "History")}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => { decide(null); showHistory(false); }}>
                  <RotateCcw size={15}/>{demo.reset}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p>{demo.reply}</p>
              <div className="mt-4 flex gap-2">
                <Button onClick={() => decide("approve")}><Check size={16}/>{demo.dm.approve}</Button>
                <Button variant="secondary" onClick={() => decide("decline")}>{demo.dm.decline}</Button>
              </div>
            </>
          )}
        </div>
      </Chat>
      <p className="mt-5 text-sm text-muted sm:ml-9">
        {ja ? "操作デモです。実際のサーバーには反映されません。" : "Demo only. No changes are made to your server."}
      </p>
    </div>
  );
}
