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
type Editor = Pick<Props, "id" | "ja" | "data"> & { config: Config; set: (config: Config) => void };

function Queue({ id, ja, always }: Pick<Props, "id" | "ja"> & { always: boolean }) {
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
            title: ja ? `${user} を承認しますか？` : `Approve ${user}?`,
            body: ja
              ? "認証済みロールを付与し、サーバーに参加できるようにします。"
              : "Grants the verified role so they can join.",
            action: ja ? "承認する" : "Approve",
          }
        : {
            title: ja ? `${user} の申請を却下しますか？` : `Reject ${user}?`,
            body: ja ? "認証済みロールは付与されません。" : "The verified role will not be granted.",
            action: ja ? "却下する" : "Reject",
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
          {ja ? "審査待ち" : "Pending review"}
          {!!rows?.length && <span className="ml-2 text-warn">{rows.length}</span>}
        </>
      }
    >
      {error && (
        <p role="alert">
          {ja
            ? "操作できません。管理者権限と参加状況を確認してください。"
            : "Check administrator access and membership."}
        </p>
      )}
      {rows?.length === 0 && (
        <p className="text-muted">{ja ? "審査待ちの申請はありません。" : "No requests waiting."}</p>
      )}
      {rows?.map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-0"
        >
          <Link to={"/dashboard/" + id + "/members?user=" + r.user}>
            {r.user}
            <small className="block text-muted">{new Date(r.joined).toLocaleString()}</small>
          </Link>
          <div className="flex gap-2">
            <Button type="button" disabled={busy} onClick={() => decide(r.id, r.user, true)}>
              {ja ? "承認" : "Approve"}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => decide(r.id, r.user, false)}>
              {ja ? "却下" : "Reject"}
            </Button>
          </div>
        </div>
      ))}
    </Group>
  );
}
const methods: Record<Gate["mode"], [string, string]> = {
  button: ["ルールを読んでボタンを押すと、認証済みになります。", "Members press a button after reading the rules."],
  web: [
    "ブラウザでBot対策の確認（Turnstile）を通すと、認証済みになります。",
    "Members pass a Turnstile check in the browser.",
  ],
  manual: [
    "申請が「審査待ち」に並び、運営が承認すると認証済みになります。",
    "Requests wait in Pending review until staff approve.",
  ],
};
function Rules({ v, patch, ja, id }: { v: Gate; patch: (value: Partial<Gate>) => void; ja: boolean; id: string }) {
  return (
    <>
      <Group title={ja ? "期限" : "Deadline"}>
        <label>
          {ja ? "認証までの制限時間（分）" : "Time to verify (minutes)"}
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
          {ja ? "時間内に認証しなかったとき" : "If not verified in time"}
          <select value={v.expiry} onChange={(e) => patch({ expiry: e.target.value as Gate["expiry"] })}>
            <option value="review">{ja ? "手動審査へ" : "Send to review"}</option>
            <option value="expire">{ja ? "認証を締め切る" : "Close request"}</option>
          </select>
        </label>
      </Group>
      <Group
        title={ja ? "怪しい参加者への追加の確認" : "Extra checks"}
        description={
          ja
            ? "条件に当てはまる人だけ、別の認証方法にします。0にすると使いません。両方に当てはまるときは手動審査が優先されます。"
            : "Use a stricter method for matching members. 0 disables. Manual review wins when both match."
        }
      >
        {(["youngHours", "raidMinutes"] as const).map((k) => {
          const mode = k === "youngHours" ? "youngMode" : "raidMode";
          return (
            <div key={k} className="space-y-2">
              <label>
                {k === "youngHours"
                  ? ja
                    ? "新規アカウントの判定期間（時間）"
                    : "Account younger than (hours)"
                  : ja
                    ? "大量参加検知後の強化時間（分）"
                    : "Minutes after raid detection"}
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
                  {ja ? "認証方法" : "Method"}
                  <select value={v[mode]} onChange={(e) => patch({ [mode]: e.target.value })}>
                    <option value="web">Web · Turnstile</option>
                    <option value="manual">{ja ? "手動審査" : "Manual review"}</option>
                  </select>
                </label>
              )}
            </div>
          );
        })}
        <Link className="link" to={"/dashboard/" + id + "/security"}>
          {ja ? "大量参加の検知設定・緊急ロックダウン" : "Raid detection and emergency lockdown"}
        </Link>
      </Group>
    </>
  );
}
export function Verification({ id, ja, data, config, set }: Editor) {
  const v = config.verification;
  const patch = (change: Partial<Gate>) => set({ ...config, verification: { ...v!, ...change } });
  const initial: Gate = {
    channelId: "",
    title: ja ? "参加ルール" : "Server rules",
    description: ja ? "ルールを確認し、同意してから参加してください。" : "Read and accept the rules to join.",
    mode: "button",
    color: "#555555",
    label: ja ? "同意して進む" : "Accept and continue",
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
        {...{ id, ja }}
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
          <strong>{ja ? "新しい参加者に認証を求める" : "Require verification for new members"}</strong>
          <small>
            {ja
              ? "認証用チャンネルは全員に公開し、他のチャンネルは認証済みロールに限定してください。チャンネル権限は自動変更されません。"
              : "Make the verification channel public and restrict other channels to verified members. Channel permissions stay unchanged."}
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
            <Group title={ja ? "基本設定" : "Basics"}>
              <label>
                {ja ? "認証チャンネル" : "Verification channel"}
                <small className="text-muted">
                  {ja
                    ? "認証メッセージを投稿します。全員が見られるチャンネルを選んでください。"
                    : "Where the verification message is posted. Must be visible to everyone."}
                </small>
                <Channel {...{ data, ja }} value={v.channelId} change={(channelId) => patch({ channelId })} />
              </label>
              <label>
                {ja ? "認証方法" : "Method"}
                <small className="text-muted">{methods[v.mode][ja ? 0 : 1]}</small>
                <select value={v.mode} onChange={(e) => patch({ mode: e.target.value as Gate["mode"] })}>
                  <option value="button">{ja ? "ボタンで同意" : "Accept rules"}</option>
                  <option value="web">{ja ? "Webで確認（Turnstile）" : "Web check (Turnstile)"}</option>
                  <option value="manual">{ja ? "運営が手動で承認" : "Manual review"}</option>
                </select>
              </label>
              {(["verified", "pending"] as const).map((k) => (
                <label key={k}>
                  {k === "verified"
                    ? ja
                      ? "認証後に付けるロール"
                      : "Verified role"
                    : ja
                      ? "認証前に付けるロール（任意）"
                      : "Unverified role (optional)"}
                  <select
                    required={k === "verified"}
                    value={v[k] ?? ""}
                    onChange={(e) => patch({ [k]: e.target.value || undefined })}
                  >
                    <option value="">
                      {k === "verified" ? (ja ? "選択してください" : "Choose a role") : ja ? "なし" : "None"}
                    </option>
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
            <Rules {...{ ja, id, v, patch }} />
          </div>
          <div className="stack live-preview">
            <Group
              title={ja ? "認証メッセージ" : "Verification message"}
              description={ja ? "認証チャンネルに投稿される内容です。" : "Posted in the verification channel."}
            >
              <div className="rounded-lg p-4" style={{ background: D.bg }}>
                <BotMessage time={ja ? "プレビュー" : "Preview"}>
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
                {ja ? "タイトル" : "Title"}
                <input required maxLength={256} value={v.title} onChange={(e) => patch({ title: e.target.value })} />
              </label>
              <MessageText
                label={ja ? "ルール・案内" : "Rules and instructions"}
                value={v.description}
                change={(description) => patch({ description })}
                limit={3500}
              />
              <label>
                {ja ? "ボタンの文字" : "Button label"}
                <input required maxLength={80} value={v.label} onChange={(e) => patch({ label: e.target.value })} />
              </label>
              <details className="more-options" open={!!v.image}>
                <summary>{ja ? "画像・色" : "Image and color"}</summary>
                <label>
                  {ja ? "画像URL" : "Image URL"}
                  <input
                    type="url"
                    pattern="https://.+"
                    maxLength={512}
                    value={v.image ?? ""}
                    onChange={(e) => patch({ image: e.target.value || undefined })}
                  />
                </label>
                <label>
                  {ja ? "色" : "Color"}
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
