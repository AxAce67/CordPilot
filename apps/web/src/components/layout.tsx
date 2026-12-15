import { Moon, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { api, inviteUrl, type Me } from "../api";
import { useI18n } from "../i18n";
import { buttonClass, Logo } from "./ui";

export function useConfig() {
  const [config, setConfig] = useState<{ discordClientId: string; mcpUrl: string } | null>(null);
  useEffect(() => {
    api.config().then(setConfig, () => {});
  }, []);
  return config;
}

export function useMe() {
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

export type NavLink = { href: string; label: string };

export function Header({ links = [] }: { links?: NavLink[] }) {
  const { t } = useI18n();
  const config = useConfig();
  const me = useMe();
  return (
    <header className={links.length ? "site-header" : "border-b border-border"}>
      <div className="mx-auto flex h-17 max-w-6xl items-center justify-between gap-1 px-5 sm:px-8">
        <div className="flex items-center gap-12">
          <Logo />
          {links.length > 0 && (
            <nav className="hidden items-center gap-6 text-[15px] font-medium lg:flex">
              {links.map((l) => (
                <a key={l.href} href={l.href} className="hover:underline underline-offset-5">
                  {l.label}
                </a>
              ))}
              <Link to="/docs" className="hover:underline">{t("nav.docs")}</Link>
            </nav>
          )}
        </div>
        <nav className="flex items-center gap-1">
          <LangSwitch />
          <ThemeSwitch />
          {me ? (
            <Link to="/dashboard" className={buttonClass("ghost", "sm")}>
              {me.image && <img src={me.image} alt="" className="size-5 rounded-full" />}
              {t("nav.dashboard")}
            </Link>
          ) : (
            <Link to="/login?next=/dashboard" className={buttonClass("primary", "sm")}>
              {t("nav.login")}
            </Link>
          )}
          {config && !links.length && (
            <a href={inviteUrl(config.discordClientId)} className={`${buttonClass("primary", "sm")} ml-2 max-sm:hidden`}>
              {t("nav.invite")}
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer({ links = [] }: { links?: NavLink[] }) {
  const { t } = useI18n();
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-12 text-[13px] text-muted sm:flex-row sm:justify-between sm:px-8">
        <div className="space-y-3">
          <Logo />
          <p>{t("footer.tagline")}</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 sm:justify-end">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="hover:underline underline-offset-5">
              {l.label}
            </a>
          ))}
          <Link to="/docs">{t("nav.docs")}</Link>
          <Link to="/terms">{t("nav.terms")}</Link>
          <Link to="/privacy">{t("nav.privacy")}</Link>
          <a href="/dashboard" className="hover:underline underline-offset-5">
            {t("nav.dashboard")}
          </a>
        </nav>
      </div>
    </footer>
  );
}

export function Page({ children, links }: { children: ReactNode; links?: NavLink[] }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header links={links} />
      <main className="flex-1">{children}</main>
      <Footer links={links} />
    </div>
  );
}
