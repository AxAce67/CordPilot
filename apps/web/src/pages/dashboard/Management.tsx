import { Busy } from "./Fields";
import { useGuildReads, useRead } from "./reads";
import { Pending } from "./Pending";
import { useI18n } from "../../i18n";
import { lazy, Suspense, useEffect, useState } from "react";
import { guildApi, ApiError, type ManagementData } from "../../api";

import { Permissions } from "./Permissions";
import { Structure } from "./Structure";
import { Community } from "./Community";
const automation = () => import("./Automation");
const events = () => import("./Events").then((m) => ({ default: m.Events }));
const giveaways = () => import("./Giveaways").then((m) => ({ default: m.Giveaways }));
const levels = () => import("./Levels").then((m) => ({ default: m.Levels }));
const staff = () => import("./Staff");
const security = () => import("./Security");
const messages = () => import("./messages/Messages").then((m) => ({ default: m.Messages }));
const Automation = lazy(automation);
const Events = lazy(events);
const Giveaways = lazy(giveaways);
const Levels = lazy(levels);
const Staff = lazy(staff);
const Security = lazy(security);
const Messages = lazy(messages);

export function prepareEditor(reads: ReturnType<typeof useGuildReads>, section: string) {
  const requests: Promise<unknown>[] = [reads.management.get()];
  if (section === "security") requests.push(security(), reads.security.get(7));
  if (section === "automation" || section === "backups") requests.push(automation(), reads.automation.get());
  if (["logs", "members", "moderation"].includes(section)) requests.push(staff());
  if (section === "logs") requests.push(reads.activity.get(""));
  if (section === "events") requests.push(events(), reads.events.get(), reads.automation.get());
  if (section === "giveaways") requests.push(giveaways(), reads.giveaways.get());
  if (section === "levels") requests.push(levels(), reads.levels.get());
  if (section === "messages") requests.push(messages());
  void Promise.allSettled(requests);
}

type PageProps = { id: string; section: string; go: (op: string) => void };
export function Management({ version, ...props }: PageProps & { version: number }) {
  const { t } = useI18n();
  const reads = useGuildReads();
  const { data, error, pending, loaded } = useRead(reads.management, undefined, version);
  const { section } = props;
  useEffect(() => {
    prepareEditor(reads, section);
  }, [reads, section, version]);
  if (error)
    return (
      <p role="alert">
        {error === 429 ? t("Too many requests. Try again in a minute.") : t("Check your permissions and form values.")}
      </p>
    );
  if (!data) return <Pending />;
  return <Editor {...props} key={loaded} data={data} refreshing={pending} />;
}

function Editor({ id, section, go, data, refreshing }: PageProps & { data: ManagementData; refreshing: boolean }) {
  const { t } = useI18n();

  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const message = t("Check your permissions and form values.");
  const plan = async (value: unknown, kind = "structure") => {
    wait(true);
    fail("");
    const path = location.pathname;
    try {
      const result = await guildApi(id).plan(kind, value);
      if (location.pathname === path) go(result.operationId);
    } catch (e) {
      fail(
        e instanceof ApiError && e.status === 429
          ? t("Too many requests. Try again in a minute.")
          : message + (e instanceof ApiError && e.status === 400 ? " " + e.message : ""),
      );
      window.scrollTo(0, 0);
    } finally {
      wait(false);
    }
  };

  if (section === "messages")
    return (
      <Suspense fallback={<Pending />}>
        <Messages {...{ data, id, t, go }} />
      </Suspense>
    );
  const props = { data, t, plan, id };
  return (
    <Busy.Provider value={busy}>
      <fieldset disabled={busy || refreshing} className="manage min-w-0">
        {error && (
          <p role="alert" className="notice danger mb-5">
            {error}
          </p>
        )}

        {["logs", "members", "moderation"].includes(section) ? (
          <Suspense fallback={<Pending />}>
            <Staff section={section} {...props} />
          </Suspense>
        ) : section === "security" ? (
          <Suspense fallback={<Pending />}>
            <Security {...props} />
          </Suspense>
        ) : section === "events" ? (
          <Suspense fallback={<Pending />}>
            <Events {...props} />
          </Suspense>
        ) : section === "giveaways" ? (
          <Suspense fallback={<Pending />}>
            <Giveaways {...props} />
          </Suspense>
        ) : section === "levels" ? (
          <Suspense fallback={<Pending />}>
            <Levels {...props} />
          </Suspense>
        ) : section === "server" ? (
          <Structure {...props} />
        ) : section === "permissions" ? (
          <Permissions {...props} />
        ) : section === "backups" || section === "automation" ? (
          <Suspense fallback={<Pending />}>
            <Automation {...props} backups={section === "backups"} />
          </Suspense>
        ) : (
          <Community {...props} verification={section === "verification"} roles={section === "roles"} />
        )}
      </fieldset>
    </Busy.Provider>
  );
}
