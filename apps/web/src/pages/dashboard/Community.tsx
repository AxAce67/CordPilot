import { Verification } from "./Verification";
import { MessageText } from "../../components/MessageText";
import { useState } from "react";
import { requiresWeb, renderNotice, roleLimit } from "../../../../../packages/core/src/modules/community-text";
import { BotMessage, Buttons, D, DButton, Embed } from "../../components/discord";
import { Channel, Group, SaveBar, type Props } from "./Fields";

type Config = Props["data"]["community"];
type Panel = Config["panels"][number];
type Editor = Pick<Props, "data" | "ja"> & { config: Config; set: (config: Config) => void };

function issue({ data, ja, config }: Omit<Editor, "set">) {
  const v = config.verification;
  if (v && requiresWeb(v) && !data.webReady)
    return ja
      ? "Web認証には運営者によるTurnstileキーの設定が必要です。"
      : "Web verification requires Turnstile keys on the server.";
  if (v && (!v.verified || !v.channelId))
    return ja ? "認証チャンネルと認証済みロールを選択してください。" : "Select a channel and verified role.";
  const panel = config.panels[0];
  if (panel && !panel.roleIds.length)
    return ja ? "パネルに表示するロールを選んでください。" : "Select at least one role.";
  if (panel && panel.roleIds.length > roleLimit(panel.style))
    return ja
      ? "ボタンは5個までです。選択メニューに切り替えるか、ロールを減らしてください。"
      : "Switch to a menu or select up to five buttons.";
  if ([config.joinRole, ...(panel?.roleIds ?? [])].some((id) => id && !data.assignable.includes(id)))
    return ja
      ? "自動ロールに付与できない項目があります。選択を解除してください。"
      : "Remove unavailable roles in Auto roles.";
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])];
  for (const [key, item] of [
    [ja ? "参加" : "Join", config.welcome],
    [ja ? "退出" : "Leave", config.leave],
    [ja ? "ロール" : "Roles", panel],
  ] as const) {
    if (!item) continue;
    if (!channels.some((c) => c.id === item.channelId && c.type === "text"))
      return ja ? key + "の投稿先を選んでください。" : "Choose a channel for " + key + ".";
    if (!item.title.trim()) return ja ? key + "のタイトルを入力してください。" : "Enter a title for " + key + ".";
  }
}

export function Community({
  data,
  ja,
  roles,
  plan,
  id,
  verification,
}: Props & { roles: boolean; verification: boolean }) {
  const [config, set] = useState(data.community);
  const error = issue({ data, ja, config });
  const dirty = JSON.stringify(config) !== JSON.stringify(data.community);
  return (
    <form
      className="community-settings"
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty && !error) plan({ config, previous: data.community }, "community");
      }}
    >
      {verification ? (
        <Verification {...{ config, set, data, id, ja }} />
      ) : roles ? (
        <Roles {...{ data, ja, config, set }} />
      ) : (
        <Notices {...{ data, ja, config, set }} />
      )}
      <SaveBar ja={ja} dirty={dirty} error={error} discard={() => set(data.community)} />
      {!roles && (
        <p className="text-muted text-xs">
          {ja
            ? "入退室の検知にはBotの Server Members Intent が必要です。"
            : "Join and leave events require the Server Members Intent."}
        </p>
      )}
    </form>
  );
}

function Roles({ data, ja, config, set }: Editor) {
  const panel = config.panels[0];
  const choices = data.roles.filter((r) => data.assignable.includes(r.id!));
  const update = (value: Partial<Panel>) => {
    if (panel) set({ ...config, panels: [{ ...panel, ...value }] });
  };
  return (
    <div className="role-settings">
      <label className="setting-row">
        <span>
          <strong>{ja ? "参加時に付与" : "Role on join"}</strong>
          <small>
            {ja
              ? "サーバーに参加したメンバー全員に自動で付与します。"
              : "Automatically give this role to every new member."}
          </small>
        </span>
        <select
          value={config.joinRole ?? ""}
          onChange={(e) => set({ ...config, joinRole: e.target.value || undefined })}
        >
          <option value="">{ja ? "なし" : "None"}</option>
          {config.joinRole && !data.assignable.includes(config.joinRole) && (
            <option disabled value={config.joinRole}>
              {ja ? "付与不可" : "Unavailable"} · {config.joinRole}
            </option>
          )}
          {choices.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <label className="setting-row">
        <span>
          <strong>{ja ? "メンバーによるロール選択" : "Self-assignable roles"}</strong>
          <small>
            {ja
              ? "Discordに選択パネルを投稿し、メンバーが自分でロールを追加・解除できるようにします。"
              : "Post a panel where members can add or remove their own roles."}
          </small>
        </span>
        <input
          role="switch"
          type="checkbox"
          checked={!!panel}
          onChange={(e) =>
            set({
              ...config,
              panels: e.target.checked
                ? [
                    data.community.panels[0] ?? {
                      key: "roles",
                      channelId: "",
                      title: ja ? "ロールを選択" : "Choose a role",
                      roleIds: [],
                      style: "buttons",
                    },
                  ]
                : [],
            })
          }
        />
      </label>
      <p className="setting-note">
        {ja
          ? "管理権限を持つロールとチケット担当は対象外です。非公開チャンネルの閲覧範囲も確認してください。"
          : "Privileged and ticket staff roles are excluded. Check private channel access before assigning roles."}
      </p>
      {panel && (
        <div className="split">
          <Group
            title={ja ? "選択パネル" : "Role panel"}
            description={ja ? "メンバーが押してロールを選ぶメッセージです。" : "The message members use to pick roles."}
          >
            <label>
              {ja ? "投稿先" : "Channel"}
              <Channel {...{ data, ja }} value={panel.channelId} change={(channelId) => update({ channelId })} />
            </label>
            <label>
              {ja ? "タイトル" : "Title"}
              <input required maxLength={256} value={panel.title} onChange={(e) => update({ title: e.target.value })} />
            </label>
            <MessageText
              label={ja ? "説明" : "Description"}
              limit={4096}
              value={panel.description ?? ""}
              change={(description) => update({ description: description || undefined })}
            />
            <div className="flex flex-wrap justify-between gap-2 items-center">
              <div className="switcher">
                {(["buttons", "select"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    aria-pressed={panel.style === style}
                    onClick={() => update({ style })}
                  >
                    {style === "buttons" ? (ja ? "ボタン" : "Buttons") : ja ? "選択メニュー" : "Menu"}
                  </button>
                ))}
              </div>
              <span className="text-muted">
                {panel.roleIds.length} / {roleLimit(panel.style)}
              </span>
            </div>
            <RolePicker {...{ panel, choices, ja, update }} />
          </Group>
          <aside className="live-preview">
            <RolePreview {...{ panel, choices, ja }} />
          </aside>
        </div>
      )}
    </div>
  );
}

type Picker = { panel: Panel; choices: Props["data"]["roles"]; ja: boolean };
function RolePicker({ panel, choices, ja, update }: Picker & { update: (patch: Partial<Panel>) => void }) {
  const [query, filter] = useState("");
  const rows = choices.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));
  const remove = (id: string) => update({ roleIds: panel.roleIds.filter((v) => v !== id) });
  return (
    <div className="space-y-2">
      {choices.length > 5 && (
        <input
          type="search"
          aria-label={ja ? "ロール検索" : "Search roles"}
          placeholder={ja ? "ロールを検索" : "Search roles"}
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
      )}
      {panel.roleIds
        .filter((id) => !choices.some((r) => r.id === id))
        .map((id) => (
          <button type="button" className="link block" key={id} onClick={() => remove(id)}>
            {ja ? "付与不可のロールを外す" : "Remove unavailable role"} · {id}
          </button>
        ))}
      <div className="checklist">
        {!rows.length && <p className="p-3 text-muted">{ja ? "該当するロールがありません" : "No matching roles"}</p>}
        {rows.map((r) => {
          const checked = panel.roleIds.includes(r.id!);
          return (
            <label className="role-choice" key={r.id}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && panel.roleIds.length >= roleLimit(panel.style)}
                onChange={() => (checked ? remove(r.id!) : update({ roleIds: [...panel.roleIds, r.id!] }))}
              />
              <span className="role-dot" style={{ background: r.color ?? "var(--muted)" }} />
              {r.name}
            </label>
          );
        })}
      </div>
    </div>
  );
}

function RolePreview({ panel, choices, ja }: Picker) {
  const labels = panel.roleIds.map((id) => choices.find((r) => r.id === id)?.name ?? id);
  return (
    <Group title={ja ? "Discordでの表示" : "Discord preview"}>
      <div className="rounded-lg p-4" style={{ background: D.bg }}>
        <BotMessage time={ja ? "プレビュー" : "Preview"}>
          <Embed color={D.sidebar} title={panel.title} description={panel.description} />
          {labels.length === 0 ? (
            <p>{ja ? "選んだロールがここに表示されます。" : "Selected roles will appear here."}</p>
          ) : panel.style === "buttons" ? (
            <Buttons>
              {labels.slice(0, 5).map((label, i) => (
                <DButton key={panel.roleIds[i]}>{label.slice(0, 80)}</DButton>
              ))}
            </Buttons>
          ) : (
            <div className="rounded p-2" style={{ background: D.sidebar }}>
              {labels.map((label, i) => (
                <p className="p-1" key={panel.roleIds[i]}>
                  {label}
                </p>
              ))}
            </div>
          )}
        </BotMessage>
      </div>
    </Group>
  );
}
function Notices({ data, ja, config, set }: Editor) {
  const [event, choose] = useState<"welcome" | "leave" | "dm">("welcome");
  const note = config[event];
  const patch = (delta: Partial<NonNullable<Config["welcome"]>>) => set({ ...config, [event]: { ...note, ...delta } });

  return (
    <>
      <div className="switcher">
        {(["welcome", "leave", "dm"] as const).map((k) => (
          <button type="button" key={k} aria-pressed={event === k} onClick={() => choose(k)}>
            {k === "dm"
              ? ja
                ? "歓迎DM"
                : "Welcome DM"
              : ja
                ? k === "welcome"
                  ? "参加"
                  : "退出"
                : k === "welcome"
                  ? "Join"
                  : "Leave"}
            {config[k] && <span className="on-dot" aria-label={ja ? "オン" : "On"} />}
          </button>
        ))}
      </div>
      <label className="setting-row">
        <span>
          <strong>{ja ? "通知を送る" : "Send notification"}</strong>
          <small>
            {event === "dm"
              ? ja
                ? "参加したメンバー本人にDMを送ります。"
                : "Send a direct message to each new member."
              : event === "welcome"
                ? ja
                  ? "メンバーの参加をチャンネルで知らせます。"
                  : "Announce new members in a channel."
                : ja
                  ? "メンバーの退出をチャンネルで知らせます。"
                  : "Announce departures in a channel."}
          </small>
        </span>
        <input
          role="switch"
          type="checkbox"
          checked={!!note}
          onChange={(e) =>
            set({
              ...config,
              [event]: e.target.checked
                ? {
                    ...(event === "dm" ? {} : { channelId: "" }),
                    title:
                      event !== "leave"
                        ? ja
                          ? "ようこそ、{user} さん"
                          : "Welcome, {user}"
                        : ja
                          ? "{user} さんが退出しました"
                          : "{user} left",
                    description: "",
                    color: "#777777",
                  }
                : undefined,
            })
          }
        />
      </label>
      {note && (
        <div className="split">
          <Group title={ja ? "メッセージの内容" : "Message"}>
            {"channelId" in note && (
              <label>
                {ja ? "投稿先" : "Channel"}
                <Channel
                  data={data}
                  ja={ja}
                  value={String(note.channelId)}
                  change={(channelId) => patch({ channelId })}
                />
              </label>
            )}
            <label>
              {ja ? "タイトル" : "Title"}
              <input required maxLength={256} value={note.title} onChange={(e) => patch({ title: e.target.value })} />
            </label>
            <MessageText
              label={ja ? "本文" : "Message"}
              limit={3500}
              value={note.description}
              change={(description) => patch({ description })}
            />
            <p className="text-muted text-xs">
              {ja ? "使える置き換え: " : "Placeholders: "}
              <code>{"{user}"}</code> {ja ? "メンバー" : "member"} · <code>{"{server}"}</code>{" "}
              {ja ? "サーバー名" : "server"} · <code>{"{count}"}</code> {ja ? "メンバー数" : "member count"}
            </p>
            <details className="more-options" open={!!(note.image || note.link)}>
              <summary>{ja ? "画像・リンク・色" : "Image, link and color"}</summary>
              <label>
                {ja ? "画像URL" : "Image URL"}
                <input
                  type="url"
                  pattern="https://.+"
                  maxLength={512}
                  value={note.image ?? ""}
                  onChange={(e) => patch({ image: e.target.value || undefined })}
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!note.link}
                  onChange={(e) =>
                    patch({ link: e.target.checked ? { label: ja ? "詳しく見る" : "Learn more", url: "" } : undefined })
                  }
                />
                {ja ? "リンクボタン" : "Link button"}
              </label>
              {note.link && (
                <>
                  <label>
                    {ja ? "ボタン名" : "Label"}
                    <input
                      required
                      maxLength={80}
                      value={note.link.label}
                      onChange={(e) => patch({ link: { ...note.link!, label: e.target.value } })}
                    />
                  </label>
                  <label>
                    URL
                    <input
                      required
                      type="url"
                      pattern="https://.+"
                      maxLength={512}
                      value={note.link.url}
                      onChange={(e) => patch({ link: { ...note.link!, url: e.target.value } })}
                    />
                  </label>
                </>
              )}
              <label>
                {ja ? "色" : "Color"}{" "}
                <input type="color" value={note.color} onChange={(e) => patch({ color: e.target.value })} />
              </label>
            </details>
          </Group>
          <div className="live-preview min-w-0">
            <Group title={ja ? "Discordでの表示" : "Discord preview"}>
              <div className="rounded-lg p-4" style={{ background: D.bg }}>
                <BotMessage time={ja ? "プレビュー" : "Preview"}>
                  <Embed {...renderNotice(note, "sora", "Community")} color={note.color} />
                  {note.image?.startsWith("https://") && (
                    <img className="mt-2 max-h-48 rounded" referrerPolicy="no-referrer" src={note.image} alt="" />
                  )}
                  {note.link && (
                    <Buttons>
                      <DButton>{note.link.label} ↗</DButton>
                    </Buttons>
                  )}
                </BotMessage>
              </div>
            </Group>
          </div>
        </div>
      )}
    </>
  );
}
