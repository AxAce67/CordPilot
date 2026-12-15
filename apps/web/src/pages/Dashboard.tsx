import { useServers } from "./dashboard/reads";
import { Pending } from "./dashboard/Pending";
import { ServerIcon } from "./dashboard/Navigation";
import { ArrowUpRight, ChevronRight, Plus, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { inviteUrl } from "../api";
import { CodeBlock } from "../components/code";
import { useConfig } from "../components/layout";
import { buttonClass } from "../components/ui";
import { useI18n } from "../i18n";
import { PageHeader, Shell } from "./dashboard/Shell";

export function Dashboard() {
  return (
    <Shell>
      <Servers />
    </Shell>
  );
}

function Servers() {
  const { t } = useI18n();

  const config = useConfig();
  const { data: guilds, error } = useServers();
  const [query, search] = useState("");
  const [codex, setCodex] = useState(false);
  const results = Array.isArray(guilds)
    ? guilds.filter((g) => g.name.toLowerCase().includes(query.trim().toLowerCase()))
    : [];
  return (
    <>
      <PageHeader title={t("Choose a server")} lead={t("Servers where CordPilot is installed and you can manage.")}>
        {config && (
          <a href={inviteUrl(config.discordClientId)} className={buttonClass("secondary")}>
            <Plus size={15} />
            {t("Add to Discord")}
          </a>
        )}
      </PageHeader>
      <section>
        {(guilds?.length ?? 0) > 6 && (
          <label className="search mb-4 max-w-sm">
            <Search size={15} />
            <input
              type="search"
              aria-label={t("Search")}
              placeholder={t("Find a server")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        )}
        {results.length ? (
          <div className="server-grid">
            {results.map((g) => (
              <Link className="server-card" key={g.id} to={"/dashboard/" + g.id}>
                <ServerIcon guild={g} />
                <span className="min-w-0 flex-1 truncate font-semibold">{g.name}</span>
                <ChevronRight size={16} className="text-muted" />
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty panel">
            {error ? (
              t("Could not load this. Please try again later.")
            ) : !guilds ? (
              <Pending />
            ) : guilds.length ? (
              t("No matching servers")
            ) : (
              t("No servers you can manage yet. Add the bot first.")
            )}
          </div>
        )}
      </section>
      {config && (
        <section className="panel mt-12 p-6">
          <div className="section-title">
            <h2>{t("Connect your AI")}</h2>
            <Link to="/docs">
              {t("Docs")}
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <p className="mb-4 text-sm leading-6 text-muted">
            {t("Register this in your AI client. The first time, your browser asks you to sign in and allow access.")}
          </p>
          <div className="switcher mb-3">
            {["Claude Code", "Codex"].map((name, i) => (
              <button key={name} aria-pressed={codex === !!i} onClick={() => setCodex(!!i)}>
                {name}
              </button>
            ))}
          </div>
          <CodeBlock
            key={String(codex)}
            code={
              (codex ? "codex mcp add cordpilot --url " : "claude mcp add --transport http cordpilot ") + config.mcpUrl
            }
            copy={t("Copy")}
            copied={t("Copied")}
          />
        </section>
      )}
    </>
  );
}
