import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import { Info, TriangleAlert } from "lucide-react";
import { CodeBlock } from "./code";

// A deliberately small subset rendered as text, so docs can never inject HTML.

interface Heading {
  id: string;
  text: string;
  level: 2 | 3;
}

export type Block =
  | { t: "h"; level: 1 | 2 | 3; text: string; id: string }
  | { t: "p"; text: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "code"; title: string; body: string }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "note"; warn: boolean; text: string }
  | { t: "directive"; name: string };

const HEADING = /^(#{1,3})\s+(.*?)(?:\s+\{#([\w-]+)\})?\s*$/;
const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, "|"));

export function parse(source: string): Block[] {
  const lines = source.replace(/\r/g, "").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  let n = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = /^```\w*(?:\s+title="([^"]*)")?\s*$/.exec(line);
    if (fence) {
      const body: string[] = [];
      for (i++; i < lines.length && !lines[i]!.startsWith("```"); i++) body.push(lines[i]!);
      i++;
      blocks.push({ t: "code", title: fence[1] ?? "", body: body.join("\n") });
      continue;
    }
    const dir = /^:::([\w-]+)\s*$/.exec(line);
    if (dir) {
      blocks.push({ t: "directive", name: dir[1]! });
      i++;
      continue;
    }
    const h = HEADING.exec(line);
    if (h) {
      blocks.push({ t: "h", level: h[1]!.length as 1 | 2 | 3, text: h[2]!, id: h[3] ?? `s${++n}` });
      i++;
      continue;
    }
    if (line.startsWith("|")) {
      const rows: string[][] = [];
      for (; i < lines.length && lines[i]!.startsWith("|"); i++)
        if (!/^\|[\s:|-]+\|?\s*$/.test(lines[i]!)) rows.push(cells(lines[i]!));
      blocks.push({ t: "table", head: rows[0] ?? [], rows: rows.slice(1) });
      continue;
    }
    if (line.startsWith(">")) {
      const text: string[] = [];
      for (; i < lines.length && lines[i]!.startsWith(">"); i++) text.push(lines[i]!.replace(/^>\s?/, ""));
      const warn = text[0]?.startsWith("! ") ?? false;
      if (warn) text[0] = text[0]!.slice(2);
      blocks.push({ t: "note", warn, text: text.join(" ") });
      continue;
    }
    const list = /^\s*([-*]|\d+\.)\s+/.exec(line);
    if (list) {
      const ordered = /\d/.test(list[1]!);
      const items: string[] = [];
      for (; i < lines.length; i++) {
        const m = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(lines[i]!);
        if (m) items.push(m[2]!);
        else if (lines[i]!.trim() && /^\s{2,}/.test(lines[i]!) && items.length)
          items[items.length - 1] += " " + lines[i]!.trim();
        else break;
      }
      blocks.push({ t: ordered ? "ol" : "ul", items });
      continue;
    }
    const text: string[] = [];
    for (; i < lines.length && lines[i]!.trim() && !/^(#|```|:::|\||>|\s*([-*]|\d+\.)\s)/.test(lines[i]!); i++)
      text.push(lines[i]!.trim());
    blocks.push({ t: "p", text: text.join(" ") });
  }
  return blocks;
}

const plain = (s: string) =>
  s
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

export function headings(blocks: Block[]): Heading[] {
  return blocks.flatMap((b) =>
    b.t === "h" && b.level > 1 ? [{ id: b.id, text: plain(b.text), level: b.level as 2 | 3 }] : [],
  );
}

export function title(blocks: Block[]): string {
  const h = blocks.find((b) => b.t === "h" && b.level === 1);
  return h?.t === "h" ? plain(h.text) : "";
}

export function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = out.length;
    if (m[1] !== undefined)
      out.push(
        <code key={k} className="md-code">
          {m[1]}
        </code>,
      );
    else if (m[2] !== undefined)
      out.push(
        <strong key={k} className="font-semibold text-text">
          {m[2]}
        </strong>,
      );
    else {
      const href = m[4]!;
      out.push(
        href.startsWith("/") || href.startsWith("#") ? (
          <Link key={k} to={href} className="md-link">
            <Inline text={m[3]!} />
          </Link>
        ) : /^https:\/\//.test(href) ? (
          <a key={k} href={href} className="md-link">
            <Inline text={m[3]!} />
          </a>
        ) : (
          m[3]
        ),
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return (
    <>
      {out.map((x, i) => (
        <Fragment key={i}>{x}</Fragment>
      ))}
    </>
  );
}

export function Markdown({
  blocks,
  directives = {},
  copy,
}: {
  blocks: Block[];
  directives?: Record<string, ReactNode>;
  copy: [string, string];
}) {
  return (
    <div className="md">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h":
            if (b.level === 1) return null;
            return b.level === 2 ? (
              <h2 key={i} id={b.id}>
                <Inline text={b.text} />
              </h2>
            ) : (
              <h3 key={i} id={b.id}>
                <Inline text={b.text} />
              </h3>
            );
          case "p":
            return (
              <p key={i}>
                <Inline text={b.text} />
              </p>
            );
          case "ul":
            return (
              <ul key={i}>
                {b.items.map((x, j) => (
                  <li key={j}>
                    <Inline text={x} />
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i}>
                {b.items.map((x, j) => (
                  <li key={j}>
                    <Inline text={x} />
                  </li>
                ))}
              </ol>
            );
          case "code":
            return <CodeBlock key={i} code={b.body} label={b.title || undefined} copy={copy[0]} copied={copy[1]} />;
          case "table":
            return (
              <div key={i} className="md-table">
                <table>
                  <thead>
                    <tr>
                      {b.head.map((c, j) => (
                        <th key={j}>
                          <Inline text={c} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) => (
                          <td key={k}>
                            <Inline text={c} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "note": {
            const Icon = b.warn ? TriangleAlert : Info;
            return (
              <div key={i} className="md-note" data-warn={b.warn || undefined}>
                <Icon size={16} />
                <p>
                  <Inline text={b.text} />
                </p>
              </div>
            );
          }
          case "directive":
            return <Fragment key={i}>{directives[b.name] ?? null}</Fragment>;
        }
      })}
    </div>
  );
}
