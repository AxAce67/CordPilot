import { useState } from "react";
import { CodeBlock } from "../../components/code";
import { buttonClass, DiscordIcon } from "../../components/ui";
import type { HomeContent } from "./content";

export function Setup({ content, mcpUrl, invite, inviteLabel }: { content: HomeContent["setup"]; mcpUrl: string; invite?: string; inviteLabel: string }) {
  const [client, setClient] = useState(0);
  const c = content.clients[client]!;
  return (
    <ol className="divide-y divide-border rounded-xl border border-border bg-surface shadow-[var(--shadow-card)]">
      {content.steps.map((title, i) => (
        <li key={title} className="grid gap-5 p-6 sm:p-8 md:grid-cols-[17rem_1fr] md:gap-10">
          <div>
            <p className="font-mono text-xs text-muted">0{i + 1}</p>
            <h3 className="mt-2 text-[17px] font-bold">{title}</h3>
            <p className="mt-2 text-sm leading-[1.8] text-muted">{content.stepBodies[i]}</p>
          </div>
          <div className="min-w-0 md:pt-6">
            {i === 0 && invite && (
              <a href={invite} className={buttonClass("primary")}>
                <DiscordIcon className="size-[18px]" />
                {inviteLabel}
              </a>
            )}
            {i === 1 && (
              <div>
                <div className="switcher">
                  {content.clients.map((cl, j) => (
                    <button key={cl.name} aria-pressed={j === client} onClick={() => setClient(j)}>
                      {cl.name}
                    </button>
                  ))}
                </div>
                {c.note && <p className="mt-3 text-[13px] leading-[1.7] text-muted">{c.note}</p>}
                <div className="mt-3">
                  <CodeBlock code={c.code(mcpUrl)} copy={content.copy} copied={content.copied} />
                </div>
              </div>
            )}
            {i === 2 && (
              <ul className="flex flex-wrap gap-2">
                {content.prompts.map((p) => (
                  <li key={p} className="rounded-full border border-border bg-bg px-3.5 py-1.5 text-[13.5px]">
                    {p}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
