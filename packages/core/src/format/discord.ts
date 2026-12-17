import { t } from "../i18n";
import { parsePreview, replaceTimes } from "./preview";

const MAX = 3800;

const escape = (text: string) =>
  text
    .replace(/https?:\/\/\S+|[\\*_~`|[\]<>]/g, (m) => (m.length > 1 ? m : "\\" + m))
    .replace(/^(?=[#+-])|^(\d+)(?=[.)])/, "$1\\");

const readable = (text: string) => replaceTimes(escape(text), (time) => `<t:${Math.floor(time.getTime() / 1000)}:f>`);

/** A plan preview as the description of a Discord embed. The first heading, the server's name, is left out. */
export function previewMarkdown(preview: string) {
  const lines = parsePreview(preview)
    .slice(1)
    .flatMap((b) => {
      if (b.kind === "heading") return [`**${readable(b.text)}**`];
      if (b.kind !== "change") return [`> ${readable(b.text)}`];
      return [`- **${readable(b.change.text)}**`, ...b.change.details.map((d) => `  - ${readable(d)}`)];
    });
  let length = 0;
  const shown = lines.filter((line) => (length += line.length + 1) <= MAX);
  if (!shown.length) shown.push(lines[0]?.slice(0, MAX) ?? "");
  return [...shown, ...(shown.length < lines.length ? [t("… (shortened)")] : [])].join("\n");
}
