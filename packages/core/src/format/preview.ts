export type Change = { sign: string; text: string; details: string[] };
type Block = { kind: "heading" | "error" | "warning"; text: string } | { kind: "change"; change: Change };

export function parsePreview(preview: string) {
  const blocks: Block[] = [];
  let current: Change | undefined;
  for (const line of preview.split("\n")) {
    if (!line.trim()) continue;
    if (/^\s/.test(line) && current) current.details.push(line.trim());
    else if (line.startsWith("[x] ")) blocks.push({ kind: "error", text: line.slice(4) });
    else if (line.startsWith("[!] ")) blocks.push({ kind: "warning", text: line.slice(4) });
    else if (line.startsWith("# ")) blocks.push({ kind: "heading", text: line.slice(2) });
    else {
      const sign = "+~-↕".includes(line[0]!) && line[1] === " " ? line[0]! : "";
      current = { sign, text: sign ? line.slice(2) : line, details: [] };
      blocks.push({ kind: "change", change: current });
    }
  }
  return blocks;
}

const TIME = /\b\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)/g;

/** Previews keep ISO times so that an AI reads them exactly; people see them in their own time zone. */
export const replaceTimes = (text: string, show: (time: Date) => string) =>
  text.replace(TIME, (iso) => {
    const time = new Date(iso);
    return Number.isNaN(+time) ? iso : show(time);
  });
