import { MemberPicker } from "./MemberPicker";
import { Check, Minus, X, Eye, TriangleAlert } from "lucide-react";
import { useSearchParams } from "react-router";

import { useState, useRef, useEffect } from "react";
import { guildApi } from "../../api";
import { Button } from "../../components/ui";
import { Review, type Props } from "./Fields";
import { Dialog, ChannelPicker, channelGroups, ChannelIcon } from "./Channels";
export function Permissions(props: Props) {
  const [params] = useSearchParams();
  return <Access key={params.toString()} {...props} params={params} />;
}
function Access({ data, id, ja, plan, params }: Props & { params: URLSearchParams }) {
  const [preview, show] = useState<"role" | "member">();
  const focus = data.roles.find((r) => r.id === params.get("role"))?.id;
  const selected = channelGroups(data)
    .flatMap((g) => g.channels)
    .find((c) => c.id === params.get("channel"))?.id;
  const [a, left] = useState(focus ?? (selected ? id : (data.roles[0]?.id ?? id))),
    [b, right] = useState(selected ? (data.roles[0]?.id ?? id) : id);
  const [channel, select] = useState(selected ?? ""),
    [member, enter] = useState("");
  const [result, set] = useState<[string[], string[]]>();
  const [loading, wait] = useState(false);
  const request = useRef(0);
  const [error, fail] = useState(false);
  const roles = [{ id, name: "@everyone" }, ...data.roles].map((r) => (
    <option key={r.id} value={r.id}>
      {r.name}
    </option>
  ));
  const role = data.roles.find((r) => r.id === a);
  const query = async () => {
    fail(false);
    set(undefined);
    const version = ++request.current;
    wait(true);
    try {
      const bits = await guildApi(id).inspect({
        left: a,
        channel: channel || undefined,
        ...(member ? { member } : { role: b }),
      });
      if (version === request.current) set(bits);
    } catch {
      if (version === request.current) fail(true);
    } finally {
      if (version === request.current) wait(false);
    }
  };
  return (
    <div className="stack">
      <form
        className="compare-form"
        onChange={() => {
          request.current++;
          set(undefined);
          fail(false);
          wait(false);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          void query();
        }}
      >
        <h2>{ja ? "権限を比較" : "Compare permissions"}</h2>
        <div className="split">
          <label>
            {ja ? "ロール A" : "Role A"}
            <select value={a} onChange={(e) => left(e.target.value)}>
              {roles}
            </select>
          </label>
          <label>
            {ja ? "比較するロール B" : "Role B"}
            <select value={b} disabled={!!member} onChange={(e) => right(e.target.value)}>
              {roles}
            </select>
          </label>
          <label>
            {ja ? "対象範囲" : "Scope"}
            <ChannelPicker
              data={data}
              ja={ja}
              value={channel}
              all
              empty={ja ? "サーバー全体" : "Server"}
              change={(v) => {
                select(v);
                request.current++;
                set(undefined);
                fail(false);
                wait(false);
              }}
            />
          </label>
          <div className="field">
            <span>{ja ? "メンバーと比較（ロール B の代わり）" : "Compare with a member instead of B"}</span>
            <MemberPicker
              id={id}
              ja={ja}
              value={member}
              change={enter}
              label={ja ? "比較するメンバー" : "Member to compare"}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => show("role")}>
            <Eye size={16} />
            {ja ? "ロール A の見え方" : "View as A"}
          </Button>
          {member && (
            <Button
              type="button"
              disabled={!/^\d{17,20}$/.test(member)}
              variant="secondary"
              onClick={() => show("member")}
            >
              {ja ? "メンバーの見え方" : "View as member"}
            </Button>
          )}
          <Button disabled={loading}>
            {loading ? (ja ? "比較中…" : "Comparing…") : ja ? "実効権限を比較" : "Compare effective permissions"}
          </Button>
        </div>
      </form>
      {preview && (
        <ViewAs
          {...{ id, data, ja }}
          role={a}
          member={preview === "member" ? member : ""}
          close={() => show(undefined)}
        />
      )}
      {error && <p role="alert">{ja ? "権限を取得できませんでした" : "Could not load permissions"}</p>}
      {result && <Comparison data={data} ja={ja} result={result} />}
      {channel ? (
        <ChannelAccess key={channel + ":" + a} channel={channel} role={a} data={data} ja={ja} plan={plan} />
      ) : (
        role && (
          <form
            key={a}
            onSubmit={(e) => {
              e.preventDefault();
              plan({
                roles: [
                  { id: role.id, name: role.name, permissions: new FormData(e.currentTarget).getAll("permission") },
                ],
              });
            }}
          >
            <h2>
              {role.name} · {ja ? "基本権限" : "Base permissions"}
            </h2>
            <div className="checklist">
              {data.permissions.map((p) => (
                <label key={p}>
                  <input type="checkbox" name="permission" value={p} defaultChecked={role.permissions?.includes(p)} />
                  <PermissionName name={p} ja={ja} dangerous={data.dangerous?.includes(p)} />
                </label>
              ))}
            </div>
            <Review ja={ja} />
          </form>
        )
      )}
    </div>
  );
}

const channelFlags = [
  "ViewChannel",
  "ReadMessageHistory",
  "SendMessages",
  "AddReactions",
  "AttachFiles",
  "EmbedLinks",
  "SendMessagesInThreads",
  "Connect",
  "Speak",
  "ManageMessages",
  "ManageChannels",
];
function ChannelAccess({ channel, role, data, ja, plan }: Omit<Props, "id"> & { channel: string; role: string }) {
  const current = data.overrides[channel]?.find((o) => o.role === role);
  const flags = data.permissions.filter((p) => channelFlags.includes(p));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const collect = (value: "allow" | "deny") =>
          data.permissions.filter((p) => (f.has(p) ? f.get(p) === value : current?.[value].includes(p)));
        plan({ channel, role, allow: collect("allow"), deny: collect("deny") }, "access");
      }}
    >
      <h2>{ja ? "ロール A のチャンネル権限" : "Channel overrides for role A"}</h2>
      <p className="text-muted">
        {ja
          ? "個別に変更するとカテゴリとの権限同期が外れる場合があります。"
          : "Custom overrides can break category permission sync."}
      </p>
      <div className="override-labels">
        <span>{ja ? "権限" : "Permission"}</span>
        <span>{ja ? "拒否" : "Deny"}</span>
        <span>{ja ? "継承" : "Inherit"}</span>
        <span>{ja ? "許可" : "Allow"}</span>
      </div>
      <div>
        {flags.map((p) => (
          <Override
            dangerous={data.dangerous?.includes(p)}
            key={p}
            ja={ja}
            name={p}
            initial={current?.allow.includes(p) ? "allow" : current?.deny.includes(p) ? "deny" : "inherit"}
          />
        ))}
      </div>
      <Review ja={ja} />
    </form>
  );
}

function Comparison({ data, ja, result: [a, b] }: Pick<Props, "data" | "ja"> & { result: [string[], string[]] }) {
  const [all, show] = useState(false);
  const differences = data.permissions.filter((p) => a.includes(p) !== b.includes(p));
  const list = all ? data.permissions : differences;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{ja ? "実効権限" : "Effective permissions"}</h2>
        <div className="switcher">
          <button aria-pressed={!all} onClick={() => show(false)}>
            {ja ? "差分" : "Differences"} · {differences.length}
          </button>
          <button aria-pressed={all} onClick={() => show(true)}>
            {ja ? "すべて" : "All"} · {data.permissions.length}
          </button>
        </div>
      </div>
      {list.length === 0 ? (
        <p role="status">{ja ? "両者の権限は同じです。" : "Both have the same permissions."}</p>
      ) : (
        <div className="checklist">
          <table className="w-full table-fixed text-left">
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                <th className="p-3">{ja ? "権限" : "Permission"}</th>
                <th className="w-16 text-center">A</th>
                <th className="w-16 text-center">B</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p} className="border-t border-border">
                  <th scope="row" className="p-3 font-normal">
                    {p}
                  </th>
                  {[a, b].map((bits, i) => (
                    <td key={i} className={"text-center " + (bits.includes(p) ? "font-semibold" : "text-muted")}>
                      {bits.includes(p) ? (ja ? "あり" : "Yes") : ja ? "なし" : "No"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
const names: Record<string, string> = {
  CreateInstantInvite: "招待を作成",
  KickMembers: "メンバーをキック",
  BanMembers: "メンバーをBAN",
  Administrator: "管理者",
  ManageChannels: "チャンネルの管理",
  ManageGuild: "サーバー管理",
  AddReactions: "リアクションを追加",
  ViewAuditLog: "監査ログを表示",
  PrioritySpeaker: "優先スピーカー",
  Stream: "画面共有",
  ViewChannel: "チャンネルを見る",
  SendMessages: "メッセージを送信",
  SendTTSMessages: "読み上げメッセージを送信",
  ManageMessages: "メッセージの管理",
  EmbedLinks: "リンクを埋め込む",
  AttachFiles: "ファイルを添付",
  ReadMessageHistory: "メッセージ履歴を読む",
  MentionEveryone: "@everyone・@here・全ロールにメンション",
  UseExternalEmojis: "外部の絵文字を使う",
  ViewGuildInsights: "サーバーインサイトを見る",
  Connect: "接続",
  Speak: "発言",
  MuteMembers: "メンバーをミュート",
  DeafenMembers: "メンバーのスピーカーをミュート",
  MoveMembers: "メンバーを移動",
  UseVAD: "音声検出を使用",
  ChangeNickname: "ニックネームの変更",
  ManageNicknames: "ニックネームの管理",
  ManageRoles: "ロールの管理",
  ManageWebhooks: "Webhookの管理",
  ManageEmojisAndStickers: "絵文字・スタンプの管理",
  ManageGuildExpressions: "絵文字・スタンプ・サウンドの管理",
  UseApplicationCommands: "アプリコマンドを使う",
  RequestToSpeak: "スピーカー参加をリクエスト",
  ManageEvents: "イベントの管理",
  ManageThreads: "スレッドの管理",
  CreatePublicThreads: "公開スレッドを作成",
  CreatePrivateThreads: "プライベートスレッドを作成",
  UseExternalStickers: "外部のスタンプを使う",
  SendMessagesInThreads: "スレッドでメッセージを送信",
  UseEmbeddedActivities: "アクティビティを使う",
  ModerateMembers: "メンバーをタイムアウト",
  ViewCreatorMonetizationAnalytics: "収益化の分析を見る",
  UseSoundboard: "サウンドボードを使う",
  CreateGuildExpressions: "絵文字・スタンプ・サウンドを作成",
  CreateEvents: "イベントを作成",
  UseExternalSounds: "外部のサウンドを使う",
  SendVoiceMessages: "ボイスメッセージを送信",
  SetVoiceChannelStatus: "ボイスチャンネルのステータスを設定",
  SendPolls: "投票を作成",
  UseExternalApps: "外部のアプリを使う",
  PinMessages: "メッセージをピン留め",
  BypassSlowmode: "低速モードの対象外",
};
function PermissionName({ name, ja, dangerous }: { name: string; ja: boolean; dangerous: boolean }) {
  return (
    <span title={name}>
      {(ja && names[name]) || name.replace(/([a-z])([A-Z])/g, "$1 $2")}
      {dangerous && (
        <span className="text-danger ml-1 inline-flex items-center gap-1 text-xs">
          <TriangleAlert size={13} />
          {ja ? "要注意" : "High impact"}
        </span>
      )}
    </span>
  );
}
function Override({
  name,
  initial,
  ja,
  dangerous,
}: {
  dangerous: boolean;
  name: string;
  initial: string;
  ja: boolean;
}) {
  const [value, set] = useState(initial);
  return (
    <div className="access-state">
      <PermissionName name={name} ja={ja} dangerous={dangerous} />
      <input type="hidden" name={name} value={value} />
      <div className="tri" role="group" aria-label={name}>
        {(["deny", "inherit", "allow"] as const).map((key, i) => {
          const Icon = [X, Minus, Check][i]!;
          const label = (ja ? ["拒否", "継承", "許可"] : ["Deny", "Inherit", "Allow"])[i];
          return (
            <button
              key={key}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={key === value}
              onClick={() => set(key)}
            >
              <Icon size={17} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
function ViewAs({
  data,
  id,
  ja,
  role,
  member,
  close,
}: Pick<Props, "data" | "id" | "ja"> & { role: string; member: string; close: () => void }) {
  const [view, set] = useState<Awaited<ReturnType<ReturnType<typeof guildApi>["viewAs"]>> | null>();
  useEffect(() => {
    let live = true;
    guildApi(id)
      .viewAs(member ? { member } : { role })
      .then(
        (r) => {
          if (live) set(r);
        },
        () => {
          if (live) set(null);
        },
      );
    return () => {
      live = false;
    };
  }, [id, member, role]);
  const allowed = new Map(view?.channels.map((c) => [c.id, c]));
  const title = member ? view?.who : (data.roles.find((r) => r.id === role)?.name ?? "@everyone");
  return (
    <Dialog title={ja ? "表示できるチャンネル" : "Visible channels"} close={close}>
      {!view ? (
        <p className="p-4">
          {view === null
            ? ja
              ? "対象と権限を確認してください"
              : "Check the member or role and your permissions"
            : "…"}
        </p>
      ) : (
        <>
          <p className="px-4 pb-3 text-sm">
            {title} · {allowed.size} {ja ? "件" : "channels"}
          </p>
          <div className="discord-view">
            {channelGroups(data).map((g) => {
              const channels = g.channels.filter((c) => allowed.has(c.id!));
              return channels.length ? (
                <div key={g.id}>
                  {g.name && <h3>{g.name}</h3>}
                  {channels.map((c) => (
                    <div className="flex gap-2 items-center py-1.5" key={c.id}>
                      <ChannelIcon type={c.type} />
                      <span className="truncate">{c.name}</span>
                      {allowed.get(c.id!)?.readOnly && <Eye size={15} />}
                    </div>
                  ))}
                </div>
              ) : null;
            })}
          </div>
          <p className="p-4 text-xs text-muted">
            {ja
              ? "現在の設定での表示です。目の印は投稿または接続が制限されたチャンネルです。"
              : "Current settings. An eye indicates restricted posting or connection."}
          </p>
        </>
      )}
    </Dialog>
  );
}
