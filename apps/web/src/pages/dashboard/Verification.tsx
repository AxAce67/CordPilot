import { type Key, type T } from "../../i18n";
import { ask } from "../../components/confirm";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { guildApi } from "../../api";
import { BotMessage, D, Embed, Buttons, DButton } from "../../components/discord";
import { MessageText } from "../../components/MessageText";
import { Button } from "../../components/ui";
import { Channel, Group, type Props } from "./Fields";

type Config = Props["data"]["community"];
type Gate = NonNullable<Config["verification"]>;
type Editor = Pick<Props, "id" | "t" | "data"> & { config: Config; set: (config: Config) => void };

function Queue({ id, t, always }: Pick<Props, "id" | "t"> & { always: boolean }) {
  const [rows, show] = useState<Awaited<ReturnType<ReturnType<typeof guildApi>["reviews"]>>>();
  const [error, fail] = useState(false),
    [busy, wait] = useState(false);
  useEffect(() => {
    let live = true;
    guildApi(id)
      .reviews()
      .then(
        (r) => {
          if (live) show(r);
        },
        () => {
          if (live) fail(true);
        },
      );
    return () => {
      live = false;
    };
  }, [id]);
  async function decide(key: string, user: string, approve: boolean) {
    const ok = await ask(
      approve
        ? {
            title: t("Approve {user}?", { user }),
            body: t("Grants the verified role so they can join."),
            action: t("Approve"),
          }
        : {
            title: t("Reject {user}?", { user }),
            body: t("The verified role will not be granted."),
            action: t("Reject"),
            danger: true,
          },
    );
    if (!ok) return;
    wait(true);
    fail(false);
    try {
      await guildApi(id).decide(key, approve);
      show((old) => old?.filter((r) => r.id !== key));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  if (!error && !rows?.length && !always) return null;
  return (
    <Group
      title={
        <>
          {t("Pending review")}
          {!!rows?.length && <span className="ml-2 text-warn">{rows.length}</span>}
        </>
      }
    >
      {error && <p role="alert">{t("Check administrator access and membership.")}</p>}
      {rows?.length === 0 && <p className="text-muted">{t("No requests waiting.")}</p>}
      {rows?.map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-0"
        >
          <Link to={"/dashboard/" + id + "/members?user=" + r.user}>
            {r.user}
            <small className="block text-muted">{new Date(r.joined).toLocaleString(t.lang)}</small>
          </Link>
          <div className="flex gap-2">
            <Button type="button" disabled={busy} onClick={() => decide(r.id, r.user, true)}>
              {t("Approve")}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => decide(r.id, r.user, false)}>
              {t("Reject")}
            </Button>
          </div>
        </div>
      ))}
    </Group>
  );
}
const methods: Record<Gate["mode"], Key> = {
  button: "Members press a button after reading the rules.",
  web: "Members pass a Turnstile check in the browser.",
  manual: "Requests wait in Pending review until staff approve.",
};
function Rules({ v, patch, t, id }: { v: Gate; patch: (value: Partial<Gate>) => void; t: T; id: string }) {
  return (
    <>
      <Group title={t("Deadline")}>
        <label>
          {t("Time to verify (minutes)")}
          <input
            type="number"
            min={1}
            max={40320}
            required
            value={v.minutes || ""}
            onChange={(e) => patch({ minutes: Number(e.target.value) })}
          />
        </label>
        <label>
          {t("If not verified in time")}
          <select value={v.expiry} onChange={(e) => patch({ expiry: e.target.value as Gate["expiry"] })}>
            <option value="review">{t("Send to review")}</option>
            <option value="expire">{t("Close request")}</option>
          </select>
        </label>
      </Group>
      <Group
        title={t("Extra checks")}
        description={t("Use a stricter method for matching members. 0 disables. Manual review wins when both match.")}
      >
        {(["youngHours", "raidMinutes"] as const).map((k) => {
          const mode = k === "youngHours" ? "youngMode" : "raidMode";
          return (
            <div key={k} className="space-y-2">
              <label>
                {k === "youngHours" ? t("Account younger than (hours)") : t("Minutes after raid detection")}
                <input
                  type="number"
                  required
                  min={0}
                  max={k === "youngHours" ? 8760 : 1440}
                  value={v[k]}
                  onChange={(e) => patch({ [k]: Number(e.target.value) })}
                />
              </label>
              {v[k] > 0 && (
                <label>
                  {t("Method")}
                  <select value={v[mode]} onChange={(e) => patch({ [mode]: e.target.value })}>
                    <option value="web">Web · Turnstile</option>
                    <option value="manual">{t("Manual review")}</option>
                  </select>
                </label>
              )}
            </div>
          );
        })}
        <Link className="link" to={"/dashboard/" + id + "/security"}>
          {t("Raid detection and emergency lockdown")}
        </Link>
      </Group>
    </>
  );
}
export function Verification({ id, t, data, config, set }: Editor) {
  const v = config.verification;
  const patch = (change: Partial<Gate>) => set({ ...config, verification: { ...v!, ...change } });
  const initial: Gate = {
    channelId: "",
    title: t("Server rules"),
    description: t("Read and accept the rules to join."),
    mode: "button",
    color: "#555555",
    label: t("Accept and continue"),
    verified: "",
    minutes: 60,
    expiry: "review",
    youngHours: 0,
    youngMode: "manual",
    raidMinutes: 0,
    raidMode: "manual",
  };
  return (
    <>
      <Queue
        {...{ id, t }}
        always={
          !!v &&
          (v.mode === "manual" ||
            v.expiry === "review" ||
            (!!v.youngHours && v.youngMode === "manual") ||
            (!!v.raidMinutes && v.raidMode === "manual"))
        }
      />
      <label className="setting-row">
        <span>
          <strong>{t("Require verification for new members")}</strong>
          <small>
            {t(
              "Make the verification channel public and restrict other channels to verified members. Channel permissions stay unchanged.",
            )}
          </small>
        </span>
        <input
          role="switch"
          type="checkbox"
          checked={!!v}
          onChange={(e) =>
            set({ ...config, verification: e.target.checked ? (data.community.verification ?? initial) : undefined })
          }
        />
      </label>
      {v && (
        <div className="split">
          <div className="stack">
            <Group title={t("Basics")}>
              <label>
                {t("Verification channel")}
                <small className="text-muted">
                  {t("Where the verification message is posted. Must be visible to everyone.")}
                </small>
                <Channel {...{ data, t }} value={v.channelId} change={(channelId) => patch({ channelId })} />
              </label>
              <label>
                {t("Method")}
                <small className="text-muted">{t(methods[v.mode])}</small>
                <select value={v.mode} onChange={(e) => patch({ mode: e.target.value as Gate["mode"] })}>
                  <option value="button">{t("Accept rules")}</option>
                  <option value="web">{t("Web check (Turnstile)")}</option>
                  <option value="manual">{t("Manual review")}</option>
                </select>
              </label>
              {(["verified", "pending"] as const).map((k) => (
                <label key={k}>
                  {k === "verified" ? t("Verified role") : t("Unverified role (optional)")}
                  <select
                    required={k === "verified"}
                    value={v[k] ?? ""}
                    onChange={(e) => patch({ [k]: e.target.value || undefined })}
                  >
                    <option value="">{k === "verified" ? t("Choose a role") : t("None")}</option>
                    {data.roles
                      .filter((r) => data.assignable.includes(r.id!))
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
            </Group>
            <Rules {...{ t, id, v, patch }} />
          </div>
          <div className="stack live-preview">
            <Group title={t("Verification message")} description={t("Posted in the verification channel.")}>
              <div className="rounded-lg p-4" style={{ background: D.bg }}>
                <BotMessage time={t("Preview")}>
                  <Embed title={v.title} description={v.description} color={v.color} />
                  {v.image?.startsWith("https://") && (
                    <img src={v.image} referrerPolicy="no-referrer" alt="" className="max-h-48 rounded" />
                  )}
                  <Buttons>
                    <DButton>{v.label}</DButton>
                  </Buttons>
                </BotMessage>
              </div>
              <label>
                {t("Title")}
                <input required maxLength={256} value={v.title} onChange={(e) => patch({ title: e.target.value })} />
              </label>
              <MessageText
                label={t("Rules and instructions")}
                value={v.description}
                change={(description) => patch({ description })}
                limit={3500}
              />
              <label>
                {t("Button label")}
                <input required maxLength={80} value={v.label} onChange={(e) => patch({ label: e.target.value })} />
              </label>
              <details className="more-options" open={!!v.image}>
                <summary>{t("Image and color")}</summary>
                <label>
                  {t("Image URL")}
                  <input
                    type="url"
                    pattern="https://.+"
                    maxLength={512}
                    value={v.image ?? ""}
                    onChange={(e) => patch({ image: e.target.value || undefined })}
                  />
                </label>
                <label>
                  {t("Color")}
                  <input type="color" value={v.color} onChange={(e) => patch({ color: e.target.value })} />
                </label>
              </details>
            </Group>
          </div>
        </div>
      )}
    </>
  );
}
