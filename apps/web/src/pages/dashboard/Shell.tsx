import { SessionReads, sessionReads, useAccount } from "./reads";
import { Sidebar } from "./Navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Navigate, Outlet } from "react-router";
import { api, type Guild } from "../../api";
import { ErrorBoundary } from "../../components/ErrorBoundary";
import { useI18n } from "../../i18n";
import "./dashboard.css";

export function DashboardSession() {
  const [reads] = useState(sessionReads);
  return (
    <SessionReads.Provider value={reads}>
      <Outlet />
    </SessionReads.Provider>
  );
}

export function Shell({
  children,
  guild,
  section,
  pending,
}: {
  children: ReactNode;
  guild?: Guild;
  section?: string;
  pending?: number;
}) {
  const { data: me, error: accountError } = useAccount();
  const { t, adopt } = useI18n();
  useEffect(() => {
    if (me) adopt(me.lang);
  }, [me]);
  const [error, setError] = useState(false);
  const logout = () =>
    api.auth.signOut().then(
      () => location.assign("/"),
      () => setError(true),
    );
  if (accountError === 401)
    return <Navigate to={"/login?next=" + encodeURIComponent(location.pathname + location.search)} replace />;
  if (accountError) return <div className="p-10 text-muted">{t("Could not load this. Please try again later.")}</div>;
  return (
    <div className="console">
      <Sidebar guild={guild} active={section} pending={pending} me={me} logout={logout} />
      <main className="workspace-main">
        {error && (
          <p role="alert" className="notice danger mb-4">
            {t("Could not load this. Please try again later.")}
          </p>
        )}
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
    </div>
  );
}

export function PageHeader({ title, lead, children }: { title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-header">
      <div className="min-w-0">
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
