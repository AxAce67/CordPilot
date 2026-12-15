import { SessionReads, sessionReads, useAccount } from "./reads";
import { Sidebar } from "./Navigation";
import { useState, type ReactNode } from "react";
import { Navigate, Outlet } from "react-router";
import { api, type Guild } from "../../api";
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
  const { t } = useI18n();
  const [error, setError] = useState(false);
  const logout = () =>
    api.auth.signOut().then(
      () => location.assign("/"),
      () => setError(true),
    );
  if (accountError === 401)
    return <Navigate to={"/login?next=" + encodeURIComponent(location.pathname + location.search)} replace />;
  if (accountError) return <div className="p-10 text-muted">{t("common.error")}</div>;
  return (
    <div className="console">
      <Sidebar guild={guild} active={section} pending={pending} me={me} logout={logout} />
      <main className="workspace-main">
        {error && (
          <p role="alert" className="notice danger mb-4">
            {t("common.error")}
          </p>
        )}
        {children}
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
