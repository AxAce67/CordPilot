import { useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { BrandMark, type BrandName } from "./brands";
import { CodeBlock } from "./code";
import { Inline } from "./Markdown";

type Client = { id: string; label: string; mark?: BrandName; body: ReactNode };

export function Clients({ url }: { url: string }) {
  const { t } = useI18n();
  const copy = [t("Copy"), t("Copied")] as const;
  const code = (code: string, label?: string) => (
    <CodeBlock code={code} label={label} copy={copy[0]} copied={copy[1]} />
  );
  const note = (text: string) => (
    <p className="text-[13.5px] leading-relaxed text-muted">
      <Inline text={text} />
    </p>
  );
  const json = (v: unknown) => JSON.stringify(v, null, 2);
  const clients: Client[] = [
    {
      id: "claude-code",
      label: "Claude Code",
      mark: "claude",
      body: (
        <>
          {code(`claude mcp add --transport http cordpilot ${url}`)}
          {note(t("Then open `/mcp` in Claude Code, pick cordpilot and sign in."))}
        </>
      ),
    },
    {
      id: "codex",
      label: "Codex",
      mark: "codex",
      body: (
        <>
          {code(`codex mcp add cordpilot --url ${url}\ncodex mcp login cordpilot`)}
          {note(t("The second command opens a browser. Sign in with Discord."))}
        </>
      ),
    },
    {
      id: "claude",
      label: "Claude",
      mark: "claude",
      body: (
        <>
          {note(
            t("Settings → Connectors → Add custom connector, then paste the URL. Same on the web and desktop apps."),
          )}
          {code(url)}
        </>
      ),
    },
    {
      id: "chatgpt",
      label: "ChatGPT",
      mark: "openai",
      body: (
        <>
          {note(t("Settings → Apps & Connectors → Create (developer mode), then paste the URL."))}
          {code(url)}
        </>
      ),
    },
    {
      id: "gemini",
      label: "Gemini CLI",
      mark: "gemini",
      body: (
        <>
          {code(`gemini mcp add --transport http cordpilot ${url}`)}
          {note(t("Then run `/mcp auth cordpilot` in Gemini CLI and sign in."))}
        </>
      ),
    },
    {
      id: "cursor",
      label: "Cursor",
      mark: "cursor",
      body: (
        <>
          {code(json({ mcpServers: { cordpilot: { url } } }), "~/.cursor/mcp.json")}
          {note(t("A browser opens on first use. Sign in with Discord."))}
        </>
      ),
    },
    {
      id: "vscode",
      label: "VS Code",
      mark: "vscode",
      body: (
        <>
          {code(json({ servers: { cordpilot: { type: "http", url } } }), ".vscode/mcp.json")}
          {note(t("A browser opens on first use. Sign in with Discord."))}
        </>
      ),
    },
    {
      id: "windsurf",
      label: "Windsurf",
      mark: "windsurf",
      body: (
        <>
          {code(json({ mcpServers: { cordpilot: { serverUrl: url } } }), "~/.codeium/windsurf/mcp_config.json")}
          {note(t("A browser opens on first use. Sign in with Discord."))}
        </>
      ),
    },
    {
      id: "other",
      label: t("Other"),
      body: (
        <>
          {note(t("Any client that supports remote MCP (Streamable HTTP) with OAuth can use a config like this."))}
          {code(json({ mcpServers: { cordpilot: { type: "http", url } } }))}
        </>
      ),
    },
  ];
  const [active, setActive] = useState(clients[0]!.id);
  const client = clients.find((c) => c.id === active) ?? clients[0]!;
  return (
    <div className="docs-clients">
      <div role="tablist" className="docs-client-tabs">
        {clients.map((c) => (
          <button key={c.id} role="tab" aria-selected={c.id === client.id} onClick={() => setActive(c.id)}>
            {c.mark && <BrandMark name={c.mark} className="size-3.5" />}
            {c.label}
          </button>
        ))}
      </div>
      <div className="space-y-3 p-4">{client.body}</div>
    </div>
  );
}
