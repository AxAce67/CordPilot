import { translate, type Lang } from "@cordpilot/core";

export interface TranscriptMessage {
  author: string;
  avatarUrl: string;
  bot: boolean;
  at: Date;
  content: string;
  attachments: { name: string; url: string }[];
  embeds: { title?: string; description?: string }[];
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeUrl = (u: string) => (/^https:\/\//.test(u) ? escape(u) : "#");

export function renderTranscript(
  meta: { lang: Lang; guild: string; ticket: string; type: string; opener: string; note?: string },
  messages: TranscriptMessage[],
): string {
  const rows = messages
    .map(
      (m) =>
        `<div class="m"><img src="${safeUrl(m.avatarUrl)}" alt=""><div><div class="h"><b>${escape(m.author)}</b>${m.bot ? '<span class="bot">BOT</span>' : ""}<time>${m.at.toISOString().replace("T", " ").slice(0, 16)}</time></div>` +
        (m.content ? `<div class="c">${escape(m.content).replace(/\n/g, "<br>")}</div>` : "") +
        m.embeds
          .map(
            (e) =>
              `<div class="e">${e.title ? `<b>${escape(e.title)}</b><br>` : ""}${escape(e.description ?? "").replace(/\n/g, "<br>")}</div>`,
          )
          .join("") +
        m.attachments
          .map(
            (a) =>
              `<div class="a">${translate(meta.lang, "Attachment")}: <a href="${safeUrl(a.url)}">${escape(a.name)}</a></div>`,
          )
          .join("") +
        "</div></div>",
    )
    .join("\n");
  return `<!doctype html><html lang="${meta.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(meta.ticket)}</title>
<style>body{margin:0;background:#313338;color:#dbdee1;font:15px/1.4 system-ui,sans-serif}header{padding:16px 20px;background:#2b2d31;border-bottom:1px solid #1e1f22}header h1{margin:0 0 4px;font-size:18px;color:#f2f3f5}header p{margin:0;color:#b5bac1;font-size:13px}main{padding:8px 20px}.m{display:flex;gap:12px;padding:8px 0}.m img{width:40px;height:40px;border-radius:50%}.h b{color:#f2f3f5}.h time{margin-left:8px;color:#949ba4;font-size:12px}.bot{margin-left:6px;background:#5865f2;color:#fff;font-size:10px;padding:1px 4px;border-radius:3px}.c{white-space:normal;word-break:break-word}.e{margin-top:4px;padding:8px 12px;background:#2b2d31;border-left:4px solid #5865f2;border-radius:4px}.a a{color:#00a8fc}.note{margin:8px 20px;padding:8px 12px;background:#4e4320;color:#f0d78c;border-radius:4px;font-size:13px}</style></head>
<body><header><h1>${escape(meta.ticket)} — ${escape(meta.type)}</h1><p>${escape(meta.guild)} ・ ${escape(meta.opener)} ・ ${messages.length} messages</p></header>${meta.note ? `<div class="note">${escape(meta.note)}</div>` : ""}<main>
${rows}
</main></body></html>`;
}
