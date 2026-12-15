import { createContext, useContext, useRef, type ReactNode } from "react";
import { Bold, Italic, Underline, Strikethrough, Code, Quote, Link2 } from "lucide-react";
import { useI18n } from "../i18n";

export function MessageText({
  value,
  change,
  label,
  limit,
  extra,
}: {
  value: string;
  change: (s: string) => void;
  label: string;
  limit: number;
  extra?: (insert: (s: string) => void) => ReactNode;
}) {
  const { lang } = useI18n();
  const ja = lang === "ja";
  const ref = useRef<HTMLTextAreaElement>(null);
  const wrap = (left: string, right = "", insert = false) => {
    const el = ref.current!;
    const a = el.selectionStart,
      b = el.selectionEnd;
    const inner = insert ? "" : value.slice(a, b);
    const next = value.slice(0, a) + left + inner + right + value.slice(b);
    if (next.length > limit) return;
    change(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + left.length, a + left.length + inner.length);
    });
  };
  const tools = [
    [Bold, ja ? "太字" : "Bold", "**", "**"],
    [Italic, ja ? "斜体" : "Italic", "*", "*"],
    [Underline, ja ? "下線" : "Underline", "__", "__"],
    [Strikethrough, ja ? "取り消し線" : "Strike", "~~", "~~"],
    [Code, ja ? "コード" : "Code", "`", "`"],
    [Quote, ja ? "引用" : "Quote", "> ", ""],
    [Link2, ja ? "リンク" : "Link", "[", "](https://)"],
  ] as const;
  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex items-center justify-between">
        <span>{label}</span>
        <small className="text-muted">
          {value.length} / {limit}
        </small>
      </div>
      <div className="rounded-lg border border-border bg-surface focus-within:border-text">
        <div className="flex flex-wrap items-center gap-0.5 border-b border-border p-1.5">
          {tools.map(([Icon, name, start, end]) => (
            <button
              key={name}
              className="rounded p-2 text-muted hover:bg-surface-2 hover:text-text"
              type="button"
              aria-label={name}
              title={name}
              onClick={() => wrap(start, end)}
            >
              <Icon size={15} />
            </button>
          ))}
          {extra?.((s) => wrap(s, "", true))}
        </div>
        <textarea
          className="block w-full bg-transparent p-3 text-sm outline-none !border-0"
          ref={ref}
          aria-label={label}
          maxLength={limit}
          rows={4}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      </div>
    </div>
  );
}

export const MentionNames = createContext(new Map<string, string>());
export function Markdown({ text }: { text: string }) {
  const names = useContext(MentionNames);
  return (
    <>
      {text
        .split(
          /(<(?:#|@&?|@!)\d{17,20}>|<a?:\w+:\d{17,20}>|@everyone|@here|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^)]+\))/g,
        )
        .map((v, i) => {
          if (i % 2 === 0) return v;
          if (/^<a?:/.test(v)) return <span key={i}>{":" + v.split(":")[1] + ":"}</span>;
          if (v.startsWith("<") || v.startsWith("@"))
            return (
              <span className="rounded bg-[#5865f2]/40 px-1 text-white" key={i}>
                {names.get(v.slice(1, -1)) ?? (v.startsWith("<") ? v.slice(1, -1) : v)}
              </span>
            );
          if (v.startsWith("**")) return <strong key={i}>{v.slice(2, -2)}</strong>;
          if (v.startsWith("__")) return <u key={i}>{v.slice(2, -2)}</u>;
          if (v.startsWith("~~")) return <s key={i}>{v.slice(2, -2)}</s>;
          if (v.startsWith("["))
            return (
              <span key={i} className="text-sky-300">
                {v.slice(1, v.indexOf("]"))}
              </span>
            );
          if (v.startsWith("`"))
            return (
              <code className="rounded bg-black/40 px-1" key={i}>
                {v.slice(1, -1)}
              </code>
            );
          return <em key={i}>{v.slice(1, -1)}</em>;
        })}
    </>
  );
}
