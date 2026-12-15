import { Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { api, inviteUrl, type Me, type PublicConfig } from "../api";
import { useI18n } from "../i18n";
import { BrandMark } from "./brands";
import { buttonClass, DiscordIcon, Logo } from "./ui";

export function useConfig() {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  useEffect(() => {
    api.config().then(setConfig, () => {});
  }, []);
  return config;
}

function useMe() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    api.me().then(setMe, () => setMe(null));
  }, []);
  return me;
}

export function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <button onClick={() => setLang(lang === "ja" ? "en" : "ja")} className={buttonClass("ghost", "sm")}>
      {lang === "ja" ? "EN" : "JA"}
    </button>
  );
}

export type Theme = "light" | "dark" | "system";
const THEME_KEY = "cordpilot.theme";
export function savedTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === "light" || t === "dark") return t;
  } catch {}
  return "system";
}
export function applyTheme(theme: Theme) {
  const dark = theme === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {}
}

export function ThemeSwitch() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const toggle = () => {
    setDark(!dark);
    applyTheme(dark ? "light" : "dark");
  };
  return (
    <button onClick={toggle} className={buttonClass("ghost", "sm")} aria-label="Toggle theme">
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

export const GITHUB = "https://github.com/AxAce67/CordPilot";

function Header() {
  const { t } = useI18n();
  const config = useConfig();
  const me = useMe();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const links = [
    { href: "/#features", label: t("nav.features") },
    { href: "/#tickets", label: t("nav.tickets") },
    { href: "/#setup", label: t("nav.setup") },
  ];
  const invite = config && (
    <a href={inviteUrl(config.discordClientId)} className={buttonClass("primary", "sm")}>
      <DiscordIcon className="size-4" />
      {t("nav.invite")}
    </a>
  );
  return (
    <header className="site-header">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-10 px-5 sm:px-8">
        <Logo />
        <nav className="site-nav">
          {links.map((l) => (
            <Link key={l.href} to={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <NavLink to="/docs">{t("nav.docs")}</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <a href={GITHUB} className={`${buttonClass("ghost", "sm")} max-sm:hidden`} aria-label="GitHub">
            <BrandMark name="github" className="size-4" />
          </a>
          <LangSwitch />
          <ThemeSwitch />
          <span className="mx-1.5 h-5 w-px bg-border max-sm:hidden" />
          {me ? (
            <Link to="/dashboard" className={buttonClass("secondary", "sm")}>
              {me.image && <img src={me.image} alt="" className="size-4 rounded-full" />}
              {t("nav.dashboard")}
            </Link>
          ) : (
            <Link to="/login?next=/dashboard" className={buttonClass("ghost", "sm") + " text-text"}>
              {t("nav.login")}
            </Link>
          )}
          <span className="ml-1 max-md:hidden">{invite}</span>
          <button
            onClick={() => setOpen(!open)}
            className={`${buttonClass("ghost", "sm")} lg:hidden`}
            aria-expanded={open}
            aria-label="Menu"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="site-menu">
          {links.map((l) => (
            <Link key={l.href} to={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <NavLink to="/docs">{t("nav.docs")}</NavLink>
          <a href={GITHUB}>GitHub</a>
          {invite && <div className="pt-3 md:hidden">{invite}</div>}
        </nav>
      )}
    </header>
  );
}

function Footer() {
  const { t } = useI18n();
  const config = useConfig();
  const columns = [
    [
      t("footer.product"),
      [
        [t("nav.features"), "/#features"],
        [t("nav.setup"), "/#setup"],
        [t("nav.dashboard"), "/dashboard"],
        ...(config ? [[t("nav.invite"), inviteUrl(config.discordClientId)]] : []),
      ],
    ],
    [
      t("footer.resources"),
      [
        [t("nav.docs"), "/docs"],
        [t("footer.tools"), "/docs/tools"],
        [t("footer.selfHost"), "/docs/self-hosting"],
        ...(config?.status ? [[t("status.title"), "/status"]] : []),
        [t("footer.source"), GITHUB],
        [t("footer.issues"), `${GITHUB}/issues`],
      ],
    ],
    [
      t("footer.legal"),
      [
        [t("nav.terms"), "/terms"],
        [t("nav.privacy"), "/privacy"],
        [t("footer.license"), `${GITHUB}/blob/main/LICENSE`],
      ],
    ],
  ] as const;
  return (
    <footer className="site-footer">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-16 sm:px-8 md:grid-cols-[1fr_auto]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-[13.5px] leading-6 text-muted">{t("footer.tagline")}</p>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 sm:gap-16">
          {columns.map(([title, links]) => (
            <div key={title}>
              <p className="site-footer-title">{title}</p>
              <ul className="mt-4 space-y-2">
                {links.map(([label, href]) => (
                  <li key={label}>
                    {href.startsWith("/") ? <Link to={href}>{label}</Link> : <a href={href}>{label}</a>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto mt-14 flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-[12px] text-muted sm:px-8">
        <span>© {new Date().getFullYear()} Aki · MIT License</span>
        <span>{t("footer.notAffiliated")}</span>
      </div>
      <div aria-hidden className="pointer-events-none mx-auto mt-8 max-w-6xl px-5 select-none sm:px-8">
        <img src="/brand/logo.svg" alt="" className="brand-light site-footer-mark" draggable={false} />
        <img src="/brand/logo-white.svg" alt="" className="brand-dark site-footer-mark" draggable={false} />
      </div>
    </footer>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
