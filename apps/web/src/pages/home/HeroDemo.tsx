import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import { BotMessage, ChannelSidebar, D, Embed } from "../../components/discord";
import type { HomeContent, Preview, ToolCall } from "./content";

const STEP = 0.45;

const duration = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);

function PreviewCard({ preview }: { preview: Preview }) {
  if (preview.kind === "list") {
    return (
      <div className="overflow-hidden rounded-lg border border-border">
        <p className="border-b border-border bg-surface-2 px-3 py-2 text-[12.5px] font-medium">{preview.title}</p>
        <ul className="divide-y divide-border text-[13px]">
          {preview.rows.map((row) => (
            <li key={row.label} className="flex items-center gap-2 px-3 py-1.5">
              {row.ok ? <Check className="size-3.5 text-ok" /> : <X className="size-3.5 text-muted" />}
              <span className="font-medium">{row.label}</span>
              <span className="ml-auto text-muted">{row.value}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (preview.kind === "channels") {
    return (
      <div className="w-48 overflow-hidden rounded-lg">
        <ChannelSidebar categories={preview.categories} />
      </div>
    );
  }
  return (
    <div className="rounded-lg p-3" style={{ background: D.bg }}>
      <BotMessage time={preview.time}>
        <Embed color={preview.color} title={preview.title} description={preview.body} />
      </BotMessage>
    </div>
  );
}

function Call({ call, approved, delay }: { call: ToolCall; approved: string; delay: number }) {
  return (
    <div
      className="rise rounded-lg border border-border bg-surface-2/60 px-3 py-2"
      style={{ animationDelay: `${delay}s` }}
    >
      <div className="flex items-center gap-2 text-[11px]">
        <span className="rounded border border-border bg-surface shrink-0 px-1.5 py-px font-mono font-medium">
          {call.tool}
        </span>
        <span className="min-w-0 truncate font-mono text-muted">{call.args}</span>
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {call.approved && (
            <span className="flex items-center gap-1 rounded bg-[#5865f2]/12 px-1.5 py-px font-medium text-[#5865f2] dark:text-[#949cf7]">
              <Check className="size-3" />
              {approved}
            </span>
          )}
          <span className="font-mono text-muted tabular-nums">{duration(call.ms)}</span>
        </span>
      </div>
      <p className="mt-1 truncate text-[12.5px] text-text/80">{call.out}</p>
    </div>
  );
}

// Every panel stays in the same grid cell so the card keeps the height of the tallest one.
function Panel({
  item,
  approved,
  active,
}: {
  item: HomeContent["chat"]["items"][number];
  approved: string;
  active: boolean;
}) {
  return (
    <div
      className={"flex flex-col gap-3 p-4 [grid-area:1/1] sm:p-5" + (active ? "" : " invisible")}
      aria-hidden={!active}
      aria-live={active ? "polite" : undefined}
    >
      <p className="rise ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-text px-3.5 py-2.5 text-[13.5px] leading-relaxed text-bg">
        {item.ask}
      </p>
      <div className="space-y-1.5">
        {item.calls.map((call, i) => (
          <Call key={call.tool + i} call={call} approved={approved} delay={(i + 1) * STEP} />
        ))}
      </div>
      <div
        className="rise grid justify-items-start gap-2"
        style={{ animationDelay: `${(item.calls.length + 1) * STEP}s` }}
      >
        <p className="max-w-[90%] rounded-xl rounded-bl-sm bg-surface-2 px-3.5 py-2.5 text-[13.5px] leading-relaxed">
          {item.answer}
        </p>
      </div>
      <div className="rise" style={{ animationDelay: `${(item.calls.length + 2) * STEP}s` }}>
        <PreviewCard preview={item.preview} />
      </div>
    </div>
  );
}

export function HeroDemo({ chat }: { chat: HomeContent["chat"] }) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [paused, setPaused] = useState(false);
  const [picked, setPicked] = useState(0);
  useEffect(() => {
    if (auto) return;
    const id = setTimeout(() => setAuto(true), 10_000);
    return () => clearTimeout(id);
  }, [auto, picked]);
  return (
    <div className="lp-chat" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div role="tablist" className="lp-chat-tabs">
        {chat.items.map((it, i) => (
          <button
            key={it.tab}
            role="tab"
            aria-selected={i === index}
            onClick={() => {
              setIndex(i);
              setAuto(false);
              setPicked((n) => n + 1);
            }}
          >
            {i === index && auto && (
              <span
                key={index}
                aria-hidden
                className="lp-chat-progress"
                style={{ animationPlayState: paused ? "paused" : "running" }}
                onAnimationEnd={() => setIndex((n) => (n + 1) % chat.items.length)}
              />
            )}
            <span className="relative">{it.tab}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)]">
        {chat.items.map((it, i) => (
          <Panel key={i === index ? `on${index}` : it.tab} item={it} approved={chat.approved} active={i === index} />
        ))}
      </div>
    </div>
  );
}
