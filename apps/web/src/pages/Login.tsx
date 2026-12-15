import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api";
import { Button, Card, DiscordIcon, Logo } from "../components/ui";
import { useI18n } from "../i18n";

// The OAuth provider sends MCP clients here with the authorize query; after signing in they continue the same request.
export function nextUrl(params: URLSearchParams) {
  if (params.has("client_id")) return `/api/auth/oauth2/authorize?${params.toString()}`;
  const next = params.get("next");
  return next?.startsWith("/") && !next.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(next) ? next : "/dashboard";
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-12">
      <Logo />
      <Card className="w-full max-w-sm p-7">{children}</Card>
    </div>
  );
}

export function Login() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [appName, setAppName] = useState<string | null>(null);
  const clientId = params.get("client_id");

  useEffect(() => {
    if (clientId)
      api.oauthClient(clientId).then(
        (c) => setAppName(c.name),
        () => setAppName(clientId),
      );
  }, [clientId]);

  const signIn = () => {
    setBusy(true);
    setError(false);
    api.auth.discord(new URL(nextUrl(params), location.origin).toString()).then(
      (r) => location.assign(r.url),
      () => {
        setBusy(false);
        setError(true);
      },
    );
  };

  return (
    <AuthShell>
      <h1 className="text-xl font-semibold tracking-tight">{t("Sign in")}</h1>
      <p className="mt-1.5 text-sm text-muted">
        {appName
          ? t("{name} wants to connect to CordPilot. Sign in to continue.", { name: appName })
          : t("Sign in with your Discord account.")}
      </p>
      <Button onClick={signIn} disabled={busy} size="lg" className="mt-6 w-full">
        <DiscordIcon />
        {t("Continue with Discord")}
      </Button>
      {error && <p className="mt-3 text-sm text-danger">{t("Could not load this. Please try again later.")}</p>}
      <p className="mt-5 text-xs leading-relaxed text-muted">
        {t("CordPilot reads the servers you are in to find the ones you can manage.")}
      </p>
    </AuthShell>
  );
}
