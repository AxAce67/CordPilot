import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { ApiError, guildApi } from "../api";
import { useI18n } from "../i18n";
import { AuthShell } from "./Login";

type Turnstile = {
  render: (node: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
export function Verify() {
  const { guild = "", id = "" } = useParams();
  const ja = useI18n().lang === "ja";
  const node = useRef<HTMLDivElement>(null);
  const [state, set] = useState("loading");
  useEffect(() => {
    let live = true,
      widget: string | undefined,
      client: Turnstile | undefined;
    const script = document.createElement("script");
    const api = guildApi(guild);
    const fail = () => {
      if (live) set("error");
    };
    async function start() {
      try {
        if (!/^\d{17,20}$/.test(guild) || !/^[-a-f0-9]{36}$/.test(id)) return fail();
        const { key } = await api.site();
        if (!live) return;
        if (!key) return fail();
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.onerror = fail;
        script.onload = () => {
          if (!live || !node.current) return;
          client = (window as Window & { turnstile?: Turnstile }).turnstile;
          if (!client) return fail();
          widget = client.render(node.current, {
            sitekey: key,
            size: "flexible",
            action: "admission",
            cData: id,
            "error-callback": fail,
            callback: (token: string) => {
              if (live)
                api.verify(id, token).then(() => {
                  if (live) set("done");
                }, fail);
            },
          });
        };
        document.head.append(script);
      } catch (e) {
        if (!live) return;
        if (e instanceof ApiError && e.status === 401)
          location.replace("/login?next=" + encodeURIComponent(location.pathname));
        else fail();
      }
    }
    void start();
    return () => {
      live = false;
      if (widget) client?.remove(widget);
      script.remove();
    };
  }, [guild, id]);
  return (
    <AuthShell>
      <h1 className="text-xl font-semibold">{ja ? "参加認証" : "Member verification"}</h1>
      <p role="status" className="my-4">
        {state === "done"
          ? ja
            ? "認証しました。Discordに戻ってください。"
            : "Verified. Return to Discord."
          : state === "error"
            ? ja
              ? "認証できません。Discordアカウントと期限を確認して再度お試しください。"
              : "Check your Discord account and deadline, then retry."
            : ja
              ? "Discordで同意したアカウントで認証します。"
              : "Verifying the Discord account that accepted the rules."}
      </p>
      <div ref={node} hidden={state !== "loading"} />
    </AuthShell>
  );
}
