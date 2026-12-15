import { useGuildReads, useRead, useServers } from "./reads";
import { BookOpen, Check, ChevronsUpDown, Inbox, LogOut, Menu, Search, Server, UserCog } from "lucide-react";
import { Link } from "react-router";
import { useEffect, useRef, useState } from "react";
import { type Guild, type Me } from "../../api";
import { LangSwitch, ThemeSwitch } from "../../components/layout";
import { Logo, Mark } from "../../components/ui";
import { useI18n } from "../../i18n";
import { ChannelIcon, channelGroups, Dialog, Filter } from "./Channels";
import { prepareEditor } from "./Management";
import { isEditor, navGroups, sections } from "./sections";
export function ServerIcon({ guild }: { guild: Guild }) {
  return guild.icon ? (
    <img
      className="server-letter"
      alt=""
      src={"https://cdn.discordapp.com/icons/" + guild.id + "/" + guild.icon + ".png?size=64"}
    />
  ) : (
    <span className="server-letter">{Array.from(guild.name)[0]}</span>
  );
}
function SearchPanel({ id, close }: { id: string; close: () => void }) {
  const ja = useI18n().lang === "ja";
  const [q, set] = useState("");
  const { data, error } = useRead(useGuildReads().management, undefined);
  const match = (name: string) => name.toLowerCase().includes(q.trim().toLowerCase());
  const base = "/dashboard/" + id;
  const pages = sections.filter(([key, j, e]) => match([key, j, e].join(" ")));
  const channels = data
    ? channelGroups(data).flatMap((g) =>
        g.channels.filter((c) => match(g.name + " #" + c.name)).map((c) => ({ ...c, parent: g.name })),
      )
    : [];
  return (
    <Dialog title={ja ? "クイック検索" : "Quick search"} close={close}>
      <Filter q={q} set={set} label={ja ? "機能・チャンネルを検索" : "Search tools or channels"} />
      <div className="cp-list" onClick={close}>
        {pages.map(([key, j, e, Icon]) => (
          <Link key={key} to={base + (key ? "/" + key : "")}>
            <Icon size={17} />
            {ja ? j : e}
          </Link>
        ))}
        {!!channels.length && <h3>{ja ? "チャンネル" : "Channels"}</h3>}
        {channels.map((c) => (
          <Link key={c.id} to={base + "/server?channel=" + c.id}>
            <ChannelIcon type={c.type} />
            <span className="truncate">{c.name}</span>
            <small className="ml-auto text-muted">{c.parent}</small>
          </Link>
        ))}
        {error ? (
          <p>{ja ? "チャンネルを取得できません" : "Could not load channels"}</p>
        ) : !data ? (
          <p>…</p>
        ) : (
          !channels.length && !pages.length && <p>{ja ? "該当なし" : "No results"}</p>
        )}
      </div>
    </Dialog>
  );
}
function AccountMenu({ me, logout }: { me: Me; logout: () => void }) {
  const { t } = useI18n();
  return (
    <details className="account">
      <summary>
        {me.image ? <img src={me.image} alt="" /> : <span className="avatar">{Array.from(me.name)[0]}</span>}
        <span className="min-w-0 flex-1 truncate">{me.name}</span>
        <ChevronsUpDown size={14} className="text-muted" />
      </summary>
      <div>
        <Link to="/dashboard/account">
          <UserCog size={14} />
          {t("nav.account")}
        </Link>
        <Link to="/dashboard">
          <Server size={14} />
          {t("dash.servers")}
        </Link>
        <button onClick={logout}>
          <LogOut size={14} />
          {t("nav.logout")}
        </button>
      </div>
    </details>
  );
}

function scrollHint(nav: HTMLElement | null) {
  if (!nav) return;
  const update = () => {
    nav.dataset.above = String(nav.scrollTop > 1);
    nav.dataset.below = String(nav.scrollTop + nav.clientHeight < nav.scrollHeight - 1);
  };
  const observer = new ResizeObserver(update);
  observer.observe(nav);
  for (const child of nav.children) observer.observe(child);
  nav.addEventListener("scroll", update, { passive: true });
  return () => {
    observer.disconnect();
    nav.removeEventListener("scroll", update);
  };
}
function GuildNav({
  guild,
  active,
  pending,
  close,
}: {
  guild: Guild;
  active?: string;
  pending?: number;
  close: () => void;
}) {
  const ja = useI18n().lang === "ja";
  const reads = useGuildReads();
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => cancel, [reads]);
  const prepare = (key: string) => {
    cancel();
    if (key === active) return;
    timer.current = window.setTimeout(() => {
      if (isEditor(key)) prepareEditor(reads, key);
      if (key === "tickets") void Promise.allSettled([reads.stats.get(), reads.tickets.get("open/1")]);
    }, 150);
  };
  return (
    <nav className="cp-nav" ref={scrollHint}>
      {navGroups.map(([j, e, keys]) => (
        <div key={e}>
          <p>{ja ? j : e}</p>
          {keys.map((key) => {
            const [, name, en, Icon] = sections.find((s) => s[0] === key)!;
            return (
              <Link
                key={key}
                aria-current={active === key ? "page" : undefined}
                onMouseEnter={() => prepare(key)}
                onMouseLeave={cancel}
                onFocus={() => prepare(key)}
                onBlur={cancel}
                onClick={() => {
                  cancel();
                  close();
                }}
                to={"/dashboard/" + guild.id + (key ? "/" + key : "")}
              >
                <Icon size={16} strokeWidth={1.75} />
                <span className="flex-1">{ja ? name : en}</span>
                {key === "approvals" && !!pending && <small>{pending}</small>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function ServerNav({ close }: { close: () => void }) {
  const { t } = useI18n();
  const { data: guilds } = useServers();
  return (
    <nav className="cp-nav" ref={scrollHint}>
      <div>
        <p>{t("dash.servers")}</p>
        {guilds?.map((g) => (
          <Link key={g.id} to={"/dashboard/" + g.id} onClick={close}>
            <ServerIcon guild={g} />
            <span className="truncate">{g.name}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function Sidebar({
  guild,
  active,
  pending,
  me,
  logout,
}: {
  guild?: Guild;
  active?: string;
  pending?: number;
  me?: Me;
  logout: () => void;
}) {
  const { lang, t } = useI18n();
  const ja = lang === "ja";
  const [modal, set] = useState<"search" | "nav" | "servers">();
  const { data: guilds = [] } = useServers();
  const close = () => set(undefined);
  useEffect(() => {
    if (!guild) return;
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]") || modal === "search") set(modal ? undefined : "search");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [guild?.id, modal]);
  const server = guild && (guilds.find((g) => g.id === guild.id) ?? guild);
  const body = (
    <div className="rail-body">
      <div className="rail-top">
        <Logo />
      </div>
      {server && (
        <>
          <button className="server-select" onClick={() => set("servers")}>
            <ServerIcon guild={server} />
            <span className="min-w-0 flex-1 text-left">
              <small>{t("dash.server")}</small>
              <span className="block truncate">{server.name || "…"}</span>
            </span>
            <ChevronsUpDown size={14} className="text-muted" />
          </button>
          <button className="cp-search" onClick={() => set("search")}>
            <Search size={15} />
            <span>{ja ? "機能・チャンネルを検索" : "Search"}</span>
            <kbd>⌘K</kbd>
          </button>
        </>
      )}
      {guild ? <GuildNav guild={guild} active={active} pending={pending} close={close} /> : <ServerNav close={close} />}
      <div className="rail-bottom">
        <div className="rail-tools">
          <Link to="/docs" className="rail-link">
            <BookOpen size={16} strokeWidth={1.75} />
            {t("nav.docs")}
          </Link>
          <LangSwitch />
          <ThemeSwitch />
        </div>
        {me && <AccountMenu me={me} logout={logout} />}
      </div>
    </div>
  );
  const title = server?.name || (active === undefined ? t("dash.servers") : "");
  return (
    <>
      <aside className="workspace-rail">{body}</aside>
      <header className="mobile-bar">
        <button aria-label={t("nav.dashboard")} onClick={() => set("nav")}>
          <Menu size={18} />
        </button>
        <Link to="/" aria-label="CordPilot">
          <Mark className="size-5" />
        </Link>
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{title}</span>
        {!!pending && guild && (
          <Link to={"/dashboard/" + guild.id + "/approvals"} className="pending-pill">
            <Inbox size={13} />
            {pending}
          </Link>
        )}
        {guild && (
          <button aria-label={ja ? "検索" : "Search"} onClick={() => set("search")}>
            <Search size={17} />
          </button>
        )}
      </header>
      {modal === "nav" && (
        <Dialog drawer title={title || "CordPilot"} close={close}>
          {body}
        </Dialog>
      )}
      {modal === "search" && guild && <SearchPanel id={guild.id} close={close} />}
      {modal === "servers" && server && (
        <Dialog title={t("dash.servers")} close={close}>
          <div className="cp-list">
            {[server, ...guilds.filter((g) => g.id !== server.id)].map((g) => (
              <Link key={g.id} to={"/dashboard/" + g.id} onClick={close}>
                <ServerIcon guild={g} />
                <span className="truncate">{g.name}</span>
                {g.id === server.id && <Check size={15} className="ml-auto" />}
              </Link>
            ))}
            <Link to="/dashboard">{ja ? "サーバー一覧へ" : "All servers"}</Link>
          </div>
        </Dialog>
      )}
    </>
  );
}
