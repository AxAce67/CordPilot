import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { api, type OAuthClientInfo } from "../api";
import { Button } from "../components/ui";
import { useI18n } from "../i18n";
import { AuthShell } from "./Login";

// Desktop MCP clients register custom schemes such as cursor://, so only script-capable schemes are refused.
const followable = (url: string) => {
  try {
    return !["javascript:", "data:", "vbscript:", "file:", "blob:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
};

export function Consent() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const clientId = params.get("client_id") ?? "";
  const [client, setClient] = useState<OAuthClientInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    api.oauthClient(clientId).then(setClient, () => setClient({ name: clientId, uri: null, icon: null }));
  }, [clientId]);

  const redirectHost = (() => {
    try {
      return new URL(params.get("redirect_uri") ?? "").host;
    } catch {
      return null;
    }
  })();

  const decide = (accept: boolean) => {
    setBusy(true);
    setError(false);
    api.auth.consent(accept, location.search.slice(1)).then(
      (r) => {
        const url = r.url ?? r.redirect_uri ?? r.redirectURI;
        if (url && followable(url)) return location.assign(url);
        setBusy(false);
        setError(true);
      },
      () => {
        setBusy(false);
        setError(true);
      },
    );
  };

  if (!client) return <AuthShell>{t("common.loading")}</AuthShell>;
  return (
    <AuthShell>
      <h1 className="text-xl font-semibold tracking-tight">{t("consent.title")}</h1>
      <p className="mt-1.5 text-sm text-muted">{t("consent.wants", { name: client.name })}</p>
      <div className="mt-5 rounded-md border border-border bg-bg p-4 text-sm">
        <p className="font-medium">{t("consent.can")}</p>
        <ul className="mt-2.5 space-y-2">
          {(["consent.can.1", "consent.can.2"] as const).map((k) => (
            <li key={k} className="flex gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-brand" />
              {t(k)}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted">{t("consent.never")}</p>
      {redirectHost && <p className="mt-2 text-xs text-muted">{t("consent.redirect", { host: redirectHost })}</p>}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => decide(false)}>
          {t("consent.deny")}
        </Button>
        <Button disabled={busy} onClick={() => decide(true)}>
          {t("consent.allow")}
        </Button>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{t("common.error")}</p>}
    </AuthShell>
  );
}
