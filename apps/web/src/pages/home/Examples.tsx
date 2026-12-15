import { Check, X } from "lucide-react";
import { Chat } from "./Chat";
import { useState } from "react";
import { BotMessage, Buttons, D, DButton, Embed } from "../../components/discord";
import type { Change, ExampleResult, HomeContent } from "./content";

function ChangeList({ changes }: { changes: Change[] }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-surface shadow-[var(--shadow-card)] px-4">
      {changes.map((change) => (
        <li className="change-row" key={change.name}>
          <span className="text-muted">
            <b className={"mr-2 font-mono " + (change.sign === "-" ? "text-danger" : change.sign === "~" ? "text-warn" : "text-ok")}>{change.sign}</b>
            {change.kind}
          </span>
          <span className="font-medium">{change.name}</span>
          <span className="text-muted">{change.note}</span>
        </li>
      ))}
    </ul>
  );
}

function Result({ result }: { result: ExampleResult }) {
  switch (result.kind) {
    case "plan":
      return <ChangeList changes={result.changes} />;
    case "inspect":
      return (
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[var(--shadow-card)] text-[15px]">
          <table className="w-full">
            <thead className="bg-surface-2 text-left text-sm text-muted">
              <tr>
                {result.headers.map((h) => (
                  <th key={h} className="px-2 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {result.rows.map((r) => (
                <tr key={r.who}>
                  <td className="px-2 py-2.5 font-medium">{r.who}</td>
                  <td className="px-2 py-2.5">
                    {r.can ? <Check className="size-4 text-ok" /> : <X className="size-4 text-muted" />}
                  </td>
                  <td className="px-2 py-2.5 text-muted">{r.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "members":
      return (
        <div className="rounded-xl border border-border bg-surface shadow-[var(--shadow-card)] p-5">
          <p className="text-[28px] font-bold tracking-tight">{result.count}</p>
          <div className="mt-2 flex flex-wrap gap-2 font-mono text-[12.5px]">
            {result.actions.map((a) => (
              <span key={a} className={`rounded border border-border px-2 py-0.5 ${a.startsWith("+") ? "text-ok" : "text-danger"}`}>
                {a}
              </span>
            ))}
          </div>
          <ul className="mt-4 divide-y divide-border border-t border-border text-[15px]">
            {result.sample.map((name) => (
              <li key={name} className="flex items-center gap-2.5 py-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-surface-2 text-[11px] font-bold text-muted">{name[0]!.toUpperCase()}</span>
                {name}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12.5px] text-muted">{result.more}</p>
        </div>
      );
    case "ticket":
      return (
        <div className="rounded-lg border border-[#2e2e2a] p-4" style={{ background: D.bg }}>
          <BotMessage time="">
            <Embed color="#4fd394" title={result.title} description={result.description} />
            <Buttons>
              {result.buttons.map((b, i) => (
                <DButton key={b} style={i === 0 ? "primary" : "secondary"}>
                  {b}
                </DButton>
              ))}
            </Buttons>
          </BotMessage>
        </div>
      );
  }
}

export function Examples({ content }: { content: HomeContent["examples"] }) {
  const [active, setActive] = useState(0);
  const item = content.items[active]!;
  return (
    <>
      <div className="switcher" role="tablist" aria-label={content.label}>
        {content.items.map((it, i) => (
          <button key={it.tab} role="tab" aria-selected={i === active} aria-pressed={i === active} onClick={() => setActive(i)}>
            {it.tab}
          </button>
        ))}
      </div>
      <div key={active} className="example" role="tabpanel">
        <div>
          <Chat prompt={item.prompt}>
            <p>{item.reply}</p>
          </Chat>
          <p className="mt-6 border-t border-border pt-4 text-sm leading-[1.8] text-muted">{item.note}</p>
        </div>
        <div className="min-w-0">
          <Result result={item.result} />
        </div>
      </div>
    </>
  );
}
