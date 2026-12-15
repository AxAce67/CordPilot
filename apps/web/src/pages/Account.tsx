import { LogOut } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { api, type ConnectedApp } from "../api";
import { ask } from "../components/confirm";
import { applyTheme, savedTheme, type Theme } from "../components/layout";
import { buttonClass } from "../components/ui";
import { LanguageSelect } from "../components/LanguageSelect";
import { useI18n, type T } from "../i18n";
import { Pending } from "./dashboard/Pending";
import { useAccount } from "./dashboard/reads";
import { PageHeader, Shell } from "./dashboard/Shell";

function Section({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <section className="settings-section">
      <h2>{title}</h2>
      {lead && <p className="settings-lead">{lead}</p>}
      <div className="settings-rows">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="settings-row">
      <div className="min-w-0 flex-1">
        <div className="font-medium">{label}</div>
        {hint && <div className="mt-0.5 text-[13px] text-muted">{hint}</div>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

function Choice<T extends string>({
  value,
  options,
  change,
  label,
}: {
  value: T;
  options: [T, string][];
  change: (v: T) => void;
  label: string;
}) {
  return (
    <div className="switcher" role="group" aria-label={label}>
      {options.map(([key, name]) => (
        <button key={key} aria-pressed={value === key} onClick={() => change(key)}>
          {name}
        </button>
      ))}
    </div>
  );
}

function AppIcon({ app }: { app: ConnectedApp }) {
  const [broken, setBroken] = useState(false);
  if (app.icon && !broken) return <img className="app-icon" src={app.icon} alt="" onError={() => setBroken(true)} />;
  return <span className="app-icon">{Array.from(app.name)[0]?.toUpperCase()}</span>;
}

function Apps({ t, date }: { t: T; date: (v: string) => string }) {
  const [apps, setApps] = useState<ConnectedApp[]>();
  const [error, setError] = useState(false);
  const load = () => api.apps().then(setApps, () => setError(true));
  useEffect(() => void load(), []);
  const revoke = async (app: ConnectedApp) => {
    const ok = await ask({
      title: t("Disconnect {name}?", { name: app.name }),
      body: t("The app loses access immediately. Connect again from the app to use it later."),
      action: t("Disconnect"),
      danger: true,
    });
    if (!ok) return;
    setError(false);
    api.revokeApp(app.id).then(load, () => setError(true));
  };
  if (error) return <Row label={t("Could not load apps")} />;
  if (!apps)
    return (
      <div className="settings-row">
        <Pending />
      </div>
    );
  if (!apps.length)
    return (
      <Row
        label={t("No connected apps")}
        hint={
          <Link to="/docs" className="underline">
            {t("How to connect an AI app")}
          </Link>
        }
      />
    );
  return apps.map((app) => (
    <Row
      key={app.id}
      label={
        <span className="flex items-center gap-2.5">
          <AppIcon app={app} />
          <span className="truncate">{app.name}</span>
        </span>
      }
      hint={[
        t("Connected: {date}", { date: date(app.granted) }),
        ...(app.lastUsed ? [t("Last used: {date}", { date: date(app.lastUsed) })] : []),
      ].join(" · ")}
    >
      <button className={buttonClass("secondary", "sm")} onClick={() => revoke(app)}>
        {t("Disconnect")}
      </button>
    </Row>
  ));
}

export function Account() {
  const { t } = useI18n();

  const { data: me } = useAccount();
  const [theme, setTheme] = useState(savedTheme);
  const [error, setError] = useState(false);
  const date = (v: string) => new Date(v).toLocaleString(t.lang, { dateStyle: "medium", timeStyle: "short" });
  const logout = () =>
    api.auth.signOut().then(
      () => location.assign("/"),
      () => setError(true),
    );
  return (
    <Shell>
      <PageHeader title={t("Account settings")} lead={t("Settings shared across all your servers")} />
      {error && (
        <p role="alert" className="notice danger mb-4">
          {t("Could not log out")}
        </p>
      )}
      <Section title={t("Discord account")}>
        <Row
          label={
            <span className="flex items-center gap-3">
              {me?.image ? (
                <img src={me.image} alt="" className="size-9 rounded-full" />
              ) : (
                <span className="app-icon size-9 rounded-full">{me && Array.from(me.name)[0]}</span>
              )}
              <span className="min-w-0">
                <span className="block truncate">{me?.name ?? "…"}</span>
                <small className="block font-mono text-[12px] font-normal text-muted">{me?.discordId}</small>
              </span>
            </span>
          }
        >
          <button className={buttonClass("secondary", "sm")} onClick={logout}>
            <LogOut size={14} />
            {t("Log out")}
          </button>
        </Row>
      </Section>
      <Section
        title={t("Connected AI apps")}
        lead={t("Apps you allowed to use CordPilot. What the AI may do is set per server under Server settings.")}
      >
        <Apps t={t} date={date} />
      </Section>
      <Section
        title={t("Appearance")}
        lead={t("The language also applies to the AI's results and approval DMs. The theme is saved in this browser")}
      >
        <Row label={t("Language")}>
          <LanguageSelect />
        </Row>
        <Row label={t("Theme")}>
          <Choice
            label={t("Theme")}
            value={theme}
            change={(next: Theme) => {
              setTheme(next);
              applyTheme(next);
            }}
            options={[
              ["light", t("Light")],
              ["dark", t("Dark")],
              ["system", t("System")],
            ]}
          />
        </Row>
      </Section>
    </Shell>
  );
}
