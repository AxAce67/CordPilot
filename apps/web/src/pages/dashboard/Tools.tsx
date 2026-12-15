import { lookup, type Key } from "../../i18n";
import { MemberPicker } from "./MemberPicker";
import { Link } from "react-router";
import { guildApi } from "../../api";
import { useLabels } from "./Operations";
import { useEffect, useState } from "react";
import { Channel, Review, type Props } from "./Fields";

const LABELS: Record<string, Key> = {
  warn: "Warning",
  warning: "Warning",
  note: "Note",
  revoke: "Revoked",
  ban_member: "Ban",
  unban_member: "Unban",
  kick_member: "Kick",
  timeout: "Timeout",
  remove_timeout: "Timeout removed",
};

export function Moderation(props: Props) {
  const { id, t } = props;
  const { date } = useLabels();
  const [rows, set] = useState<Awaited<ReturnType<ReturnType<typeof guildApi>["moderation"]>> | null>();
  useEffect(() => {
    let live = true;
    guildApi(id)
      .moderation()
      .then(
        (log) => {
          if (live) set(log);
        },
        () => {
          if (live) set(null);
        },
      );
    return () => {
      live = false;
    };
  }, [id]);
  return (
    <div className="sections">
      <div className="split">
        <MemberAction {...props} />
        <AutoMod {...props} />
      </div>
      <section>
        <div className="section-title">
          <h2>{t("Your moderation actions")}</h2>
        </div>
        {rows === null ? (
          <p className="notice danger">{t("Could not load log")}</p>
        ) : (
          rows && (
            <div className={rows.length ? "records" : undefined}>
              {!rows.length && <p className="empty panel">{t("No applied actions")}</p>}
              {rows.map((r) => (
                <Link className="backup-row justify-between" key={r.id} to={"?op=" + r.id}>
                  <span>
                    <strong className="font-medium">{lookup(t, LABELS, r.kind)}</strong>{" "}
                    <span className="text-muted">· {r.target}</span>
                  </span>
                  <time className="text-muted">{date(r.createdAt)}</time>
                </Link>
              ))}
            </div>
          )
        )}
      </section>
    </div>
  );
}

function MemberAction({ data, t, plan, id }: Props) {
  const [action, choose] = useState("timeout");
  const [channel, select] = useState("");
  const [user, target] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!user) return;
        const f = new FormData(e.currentTarget);
        const reason = f.get("reason");
        if (action === "warning") plan({ user, reason, channel }, "warning");
        else plan({ action, user, reason, minutes: Number(f.get("minutes")) }, "timeout");
      }}
    >
      <h2>{t("Member action")}</h2>
      <p className="text-muted">
        <Link className="link" to={"/dashboard/" + id + "/members"}>
          {t("For warnings and roles, use the Members page.")}
        </Link>
      </p>
      <label>
        {t("Action")}
        <select value={action} onChange={(e) => choose(e.target.value)}>
          <option value="timeout">{t("Timeout")}</option>
          <option value="remove_timeout">{t("Remove timeout")}</option>
          <option value="warning">{t("Post a warning")}</option>
        </select>
      </label>
      <div className="field">
        <span>{t("Member")}</span>
        <MemberPicker id={id} t={t} value={user} change={target} label={t("Member")} />
      </div>
      {action === "timeout" && (
        <label>
          {t("Minutes")}
          <input name="minutes" required type="number" min={1} max={40320} defaultValue={10} />
        </label>
      )}
      {action === "warning" && (
        <label>
          {t("Visible to channel readers, no ping")}
          <Channel {...{ data, t }} value={channel} change={select} />
        </label>
      )}
      <label>
        {t("Reason or warning")}
        <textarea name="reason" required maxLength={400} />
      </label>
      <Review t={t} disabled={!user} />
    </form>
  );
}
function AutoMod({ data, t, plan }: Props) {
  const [spam, rule] = useState("spam");
  const existing = data.automod.find((r) => r.trigger.type === spam);
  const [logs, change] = useState<Record<string, string>>({});
  const log = logs[spam] ?? existing?.actions.find((a) => a.type === "alert")?.channel ?? "";
  const timeout = existing?.actions.find((a) => a.type === "timeout");
  const name = existing?.name ?? "CordPilot · " + spam;
  if (data.canReadAutoMod === false)
    return (
      <section>
        <h2>Discord AutoMod</h2>
        <p>{t("The bot needs Manage Server to read rules.")}</p>
      </section>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const trigger =
          spam === "spam" ? { type: spam } : { ...existing?.trigger, type: spam, limit: Number(f.get("limit")) };
        const actions = (existing?.actions ?? [])
          .filter((a) => (a.type === "alert" ? !!log : a.type !== "block" || f.has("block")))
          .map((a) => (a.type === "alert" ? { ...a, channel: log } : a));
        if (f.has("block") && !actions.some((a) => a.type === "block")) actions.push({ type: "block" });
        if (log && !actions.some((a) => a.type === "alert")) actions.push({ type: "alert", channel: log });
        plan({
          automod: [
            {
              ...existing,
              name,
              enabled: f.has("enabled"),
              trigger,
              actions,
            },
          ],
        });
      }}
    >
      <h2>Discord AutoMod</h2>
      <p className="text-muted">{t("Discord's built-in filter. Works even when the bot is offline.")}</p>
      <label>
        {t("Rule")}
        <select value={spam} onChange={(e) => rule(e.target.value)}>
          <option value="spam">{t("Spam")}</option>
          <option value="mention_spam">{t("Mention spam")}</option>
        </select>
      </label>
      <p className="text-muted text-xs">
        {existing ? t("Editing “{name}”.", { name }) : t("Not set up. Creates “{name}”.", { name })}
      </p>
      {spam !== "spam" && (
        <label>
          {t("Mention limit")}
          <input
            name="limit"
            required
            type="number"
            min={1}
            max={50}
            defaultValue={existing?.trigger.type === "mention_spam" ? existing.trigger.limit : 5}
          />
        </label>
      )}
      <label key={spam} className="check">
        <input type="checkbox" name="enabled" defaultChecked={existing?.enabled ?? true} />
        {t("Enable rule")}
      </label>
      <label key={"block" + spam} className="check">
        <input
          type="checkbox"
          name="block"
          required={!log && !timeout}
          defaultChecked={existing ? existing.actions.some((a) => a.type === "block") : true}
        />
        {t("Block matching messages")}
      </label>
      <label>
        {t("Admin alert channel")}
        <Channel {...{ data, t }} value={log} change={(value) => change({ ...logs, [spam]: value })} optional />
      </label>
      {timeout && <p className="text-muted">{t("Keeping timeout · {seconds} s", { seconds: timeout.seconds })}</p>}
      <Review t={t} />
    </form>
  );
}
