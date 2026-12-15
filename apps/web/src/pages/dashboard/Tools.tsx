import { MemberPicker } from "./MemberPicker";
import { Link } from "react-router";
import { guildApi } from "../../api";
import { useLabels } from "./Operations";
import { useEffect, useState } from "react";
import { Channel, Review, type Props } from "./Fields";

export function Moderation(props: Props) {
  const { id, ja } = props;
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
  const labels: Record<string, string> = {
    warn: "警告",
    note: "メモ",
    revoke: "取り消し",
    ban_member: "BAN",
    unban_member: "BAN解除",
    kick_member: "キック",
    timeout: "タイムアウト",
    remove_timeout: "解除",
    warning: "警告",
    automod: "AutoMod",
  };
  return (
    <div className="sections">
      <div className="split">
        <MemberAction {...props} />
        <AutoMod {...props} />
      </div>
      <section>
        <div className="section-title">
          <h2>{ja ? "自分が行った対応" : "Your moderation actions"}</h2>
        </div>
        {rows === null ? (
          <p className="notice danger">{ja ? "取得できませんでした" : "Could not load log"}</p>
        ) : (
          rows && (
            <div className={rows.length ? "records" : undefined}>
              {!rows.length && (
                <p className="empty panel">{ja ? "適用済みの操作はありません" : "No applied actions"}</p>
              )}
              {rows.map((r) => (
                <Link className="backup-row justify-between" key={r.id} to={"?op=" + r.id}>
                  <span>
                    <strong className="font-medium">{ja ? (labels[r.kind] ?? r.kind) : r.kind}</strong>{" "}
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

function MemberAction({ data, ja, plan, id }: Props) {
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
      <h2>{ja ? "メンバー対応" : "Member action"}</h2>
      <p className="text-muted">
        {ja ? "警告の記録やロールの変更は " : "For warnings and roles, use "}
        <Link className="link" to={"/dashboard/" + id + "/members"}>
          {ja ? "メンバー" : "Members"}
        </Link>
        {ja ? " から行えます。" : "."}
      </p>
      <label>
        {ja ? "操作" : "Action"}
        <select value={action} onChange={(e) => choose(e.target.value)}>
          <option value="timeout">{ja ? "タイムアウト" : "Timeout"}</option>
          <option value="remove_timeout">{ja ? "タイムアウトを解除" : "Remove timeout"}</option>
          <option value="warning">{ja ? "チャンネルに警告を投稿" : "Post a warning"}</option>
        </select>
      </label>
      <div className="field">
        <span>{ja ? "対象のメンバー" : "Member"}</span>
        <MemberPicker id={id} ja={ja} value={user} change={target} label={ja ? "対象のメンバー" : "Member"} />
      </div>
      {action === "timeout" && (
        <label>
          {ja ? "時間（分）" : "Minutes"}
          <input name="minutes" required type="number" min={1} max={40320} defaultValue={10} />
        </label>
      )}
      {action === "warning" && (
        <label>
          {ja ? "投稿先（閲覧者全員に公開、通知なし）" : "Visible to channel readers, no ping"}
          <Channel {...{ data, ja }} value={channel} change={select} />
        </label>
      )}
      <label>
        {ja ? "理由・警告文" : "Reason or warning"}
        <textarea name="reason" required maxLength={400} />
      </label>
      <Review ja={ja} disabled={!user} />
    </form>
  );
}
function AutoMod({ data, ja, plan }: Props) {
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
        <p>{ja ? "ルールの取得にはBotのサーバー管理権限が必要です。" : "The bot needs Manage Server to read rules."}</p>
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
      <p className="text-muted">
        {ja
          ? "Discordに組み込まれた自動検閲です。Botが止まっていても働きます。"
          : "Discord's built-in filter. Works even when the bot is offline."}
      </p>
      <label>
        {ja ? "ルール" : "Rule"}
        <select value={spam} onChange={(e) => rule(e.target.value)}>
          <option value="spam">{ja ? "スパム" : "Spam"}</option>
          <option value="mention_spam">{ja ? "大量メンション" : "Mention spam"}</option>
        </select>
      </label>
      <p className="text-muted text-xs">
        {existing
          ? (ja ? "既存のルール「" : "Editing \u201c") + name + (ja ? "」を編集します。" : "\u201d.")
          : (ja ? "まだありません。「" : "Not set up. Creates \u201c") + name + (ja ? "」を作成します。" : "\u201d.")}
      </p>
      {spam !== "spam" && (
        <label>
          {ja ? "メンション上限" : "Mention limit"}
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
        {ja ? "ルールを有効にする" : "Enable rule"}
      </label>
      <label key={"block" + spam} className="check">
        <input
          type="checkbox"
          name="block"
          required={!log && !timeout}
          defaultChecked={existing ? existing.actions.some((a) => a.type === "block") : true}
        />
        {ja ? "該当メッセージをブロック" : "Block matching messages"}
      </label>
      <label>
        {ja ? "管理者用ログの送信先" : "Admin alert channel"}
        <Channel {...{ data, ja }} value={log} change={(value) => change({ ...logs, [spam]: value })} optional />
      </label>
      {timeout && (
        <p className="text-muted">
          {ja ? "既存のタイムアウトを維持" : "Keeping timeout"} · {timeout.seconds} {ja ? "秒" : "s"}
        </p>
      )}
      <Review ja={ja} />
    </form>
  );
}
