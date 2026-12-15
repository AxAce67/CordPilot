import { useGuildReads, useRead, useServers } from "./reads";
import { BookOpen, Check, ChevronsUpDown, Inbox, LogOut, Menu, Search, Server, UserCog } from "lucide-react";
import { Link } from "react-router";
import { useEffect, useRef, useState } from "react";
import { type Guild, type Me } from "../../api";
import { LanguageSelect } from "../../components/LanguageSelect";
import { ThemeSwitch } from "../../components/layout";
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
  const { t } = useI18n();
  const [q, set] = useState("");
  const { data, error } = useRead(useGuildReads().management, undefined);
  const match = (name: string) => name.toLowerCase().includes(q.trim().toLowerCase());
  const base = "/dashboard/" + id;
  const pages = sections.filter(([key, name]) => match([key, name, t(name)].join(" ")));
  const channels = data
    ? channelGroups(data).flatMap((g) =>
        g.channels.filter((c) => match(g.name + " #" + c.name)).map((c) => ({ ...c, parent: g.name })),
      )
    : [];
  return (
    <Dialog title={t("Quick search")} close={close}>
      <Filter q={q} set={set} label={t("Search tools or channels")} />
      <div className="cp-list" onClick={close}>
        {pages.map(([key, name, Icon]) => (
          <Link key={key} to={base + (key ? "/" + key : "")}>
            <Icon size={17} />
            {t(name)}
          </Link>
        ))}
        {!!channels.length && <h3>{t("Channels")}</h3>}
        {channels.map((c) => (
          <Link key={c.id} to={base + "/server?channel=" + c.id}>
            <ChannelIcon type={c.type} />
            <span className="truncate">{c.name}</span>
            <small className="ml-auto text-muted">{c.parent}</small>
          </Link>
        ))}
        {error ? (
          <p>{t("Could not load channels")}</p>
        ) : !data ? (
          <p>…</p>
        ) : (
          !channels.length && !pages.length && <p>{t("No results")}</p>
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
          {t("Account settings")}
        </Link>
        <Link to="/dashboard">
          <Server size={14} />
          {t("Servers")}
        </Link>
        <button onClick={logout}>
          <LogOut size={14} />
          {t("Sign out")}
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
  const { t } = useI18n();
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
      {navGroups.map(([group, keys]) => (
        <div key={group}>
          <p>{t(group)}</p>
          {keys.map((key) => {
            const [, name, Icon] = sections.find((s) => s[0] === key)!;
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
                <span className="flex-1">{t(name)}</span>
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
        <p>{t("Servers")}</p>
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
  const { t } = useI18n();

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
              <small>{t("Server")}</small>
              <span className="block truncate">{server.name || "…"}</span>
            </span>
            <ChevronsUpDown size={14} className="text-muted" />
          </button>
          <button className="cp-search" onClick={() => set("search")}>
            <Search size={15} />
            <span>{t("Search tools or channels")}</span>
            <kbd>⌘K</kbd>
          </button>
        </>
      )}
      {guild ? <GuildNav guild={guild} active={active} pending={pending} close={close} /> : <ServerNav close={close} />}
      <div className="rail-bottom">
        <div className="rail-tools">
          <Link to="/docs" className="rail-link">
            <BookOpen size={16} strokeWidth={1.75} />
            {t("Docs")}
          </Link>
          <LanguageSelect compact />
          <ThemeSwitch />
        </div>
        {me && <AccountMenu me={me} logout={logout} />}
      </div>
    </div>
  );
  const title = server?.name || (active === undefined ? t("Servers") : "");
  return (
    <>
      <aside className="workspace-rail">{body}</aside>
      <header className="mobile-bar">
        <button aria-label={t("Dashboard")} onClick={() => set("nav")}>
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
          <button aria-label={t("Search")} onClick={() => set("search")}>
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
        <Dialog title={t("Servers")} close={close}>
          <div className="cp-list">
            {[server, ...guilds.filter((g) => g.id !== server.id)].map((g) => (
              <Link key={g.id} to={"/dashboard/" + g.id} onClick={close}>
                <ServerIcon guild={g} />
                <span className="truncate">{g.name}</span>
                {g.id === server.id && <Check size={15} className="ml-auto" />}
              </Link>
            ))}
            <Link to="/dashboard">{t("All servers")}</Link>
          </div>
        </Dialog>
      )}
    </>
  );
}
