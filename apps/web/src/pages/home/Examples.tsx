import { AtSign, Check, Folder, Hash, X, type LucideIcon } from "lucide-react";
import { useI18n } from "../../i18n";
import { Chat } from "./Chat";
import { useState } from "react";
import { BotMessage, Buttons, D, DButton, Embed } from "../../components/discord";
import type { Change, ExampleResult, HomeContent } from "./content";

const KIND_ICONS: Record<string, LucideIcon> = { ロール: AtSign, role: AtSign, カテゴリ: Folder, category: Folder, チャンネル: Hash, channel: Hash };

function ChangeList({ changes }: { changes: Change[] }) {
  const ja = useI18n().lang === "ja";
  return (
    <div className="lp-window">
      <div className="lp-window-head">
        <strong>{ja ? "変更案" : "Plan"}</strong>
        <span className="ml-auto text-xs text-muted">{ja ? "まだ反映されていません" : "Not applied yet"}</span>
      </div>
      <ul className="divide-y divide-border px-4">
        {changes.map((change) => {
          const Icon = KIND_ICONS[change.kind.toLowerCase()];
          return (
            <li className="change-row" key={change.name}>
              <span className="flex items-center gap-2 text-muted">
                <b className={"font-mono " + (change.sign === "-" ? "text-danger" : change.sign === "~" ? "text-warn" : "text-ok")}>{change.sign}</b>
                {Icon && <Icon size={14} className="shrink-0" />}
                {change.kind}
              </span>
              <span className="font-medium">{change.name}</span>
              <span className="text-muted">{change.note}</span>
            </li>
          );
        })}
      </ul>
      <div className="lp-window-foot">
        <span className="lp-plan-go">
          <Check size={12} strokeWidth={3} />
          {ja ? "承認" : "Approve"}
        </span>
        <span className="lp-plan-go subtle">{ja ? "却下" : "Decline"}</span>
      </div>
    </div>
  );
}

function Result({ result }: { result: ExampleResult }) {
  switch (result.kind) {
    case "plan":
      return <ChangeList changes={result.changes} />;
    case "inspect":
      return (
        <div className="lp-window text-[15px]">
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
        <div className="lp-window p-5">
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
        <div className="flex flex-col gap-6 self-stretch">
          <Chat prompt={item.prompt}>
            <p>{item.reply}</p>
          </Chat>
          <p className="mt-auto rounded-xl bg-surface-2 px-4 py-3 text-sm leading-[1.8] text-muted">{item.note}</p>
        </div>
        <div className="min-w-0">
          <Result result={item.result} />
        </div>
      </div>
    </>
  );
}
