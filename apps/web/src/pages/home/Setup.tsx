import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { Clients } from "../../components/Clients";
import { buttonClass, DiscordIcon } from "../../components/ui";
import type { HomeContent } from "./content";

export function Setup({
  content,
  mcpUrl,
  invite,
  inviteLabel,
}: {
  content: HomeContent["setup"];
  mcpUrl: string;
  invite?: string;
  inviteLabel: string;
}) {
  const visual = [
    <div className="grid gap-3">
      {invite && (
        <a href={invite} className={`${buttonClass("primary")} w-fit`}>
          <DiscordIcon className="size-[18px]" />
          {inviteLabel}
        </a>
      )}
      <ul className="setup-checks">
        {content.checks.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>,
    <Clients url={mcpUrl} />,
    <ol className="setup-modes">
      {content.modes.map(([name, body], i) => (
        <li key={name} data-recommended={i === 1 || undefined}>
          <strong>{name}</strong>
          <span>{body}</span>
        </li>
      ))}
    </ol>,
    <div className="grid gap-5 sm:grid-cols-2">
      {content.prompts.map(([label, items]) => (
        <div key={label}>
          <p className="mb-2.5 text-[12.5px] font-medium text-muted">{label}</p>
          <ul className="grid gap-2">
            {items.map((p) => (
              <li key={p} className="rounded-lg border border-border bg-bg px-3.5 py-2 text-[13.5px]">
                {p}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>,
  ];
  return (
    <>
      <ol className="divide-y divide-border rounded-xl border border-border bg-surface">
        {content.steps.map(([title, body, more], i) => (
          <li key={title} className="grid gap-5 p-6 sm:p-8 md:grid-cols-[17rem_1fr] md:gap-10">
            <div>
              <p className="font-mono text-xs text-muted">0{i + 1}</p>
              <h3 className="mt-2 text-[17px] font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-[1.8] text-muted">{body}</p>
              <Link to={more} className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium hover:underline">
                {content.more}
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className="min-w-0">{visual[i]}</div>
          </li>
        ))}
      </ol>
      <Link to="/docs/getting-started" className="action subtle mt-8 w-fit">
        {content.guide}
        <ArrowRight size={16} />
      </Link>
    </>
  );
}
