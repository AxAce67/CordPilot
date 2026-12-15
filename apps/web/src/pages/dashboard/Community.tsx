import { type T } from "../../i18n";
import { Verification } from "./Verification";
import { MessageText } from "../../components/MessageText";
import { useState } from "react";
import { requiresWeb, renderNotice, roleLimit } from "../../../../../packages/core/src/modules/community-text";
import { BotMessage, Buttons, D, DButton, Embed } from "../../components/discord";
import { Channel, Group, SaveBar, type Props } from "./Fields";

type Config = Props["data"]["community"];
type Panel = Config["panels"][number];
type Editor = Pick<Props, "data" | "t"> & { config: Config; set: (config: Config) => void };

function issue({ data, t, config }: Omit<Editor, "set">) {
  const v = config.verification;
  if (v && requiresWeb(v) && !data.webReady) return t("Web verification requires Turnstile keys on the server.");
  if (v && (!v.verified || !v.channelId)) return t("Select a channel and verified role.");
  const panel = config.panels[0];
  if (panel && !panel.roleIds.length) return t("Select at least one role.");
  if (panel && panel.roleIds.length > roleLimit(panel.style))
    return t("Switch to a menu or select up to five buttons.");
  if ([config.joinRole, ...(panel?.roleIds ?? [])].some((id) => id && !data.assignable.includes(id)))
    return t("Remove unavailable roles in Auto roles.");
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])];
  for (const [key, item] of [
    [t("Join"), config.welcome],
    [t("Leave"), config.leave],
    [t("Roles"), panel],
  ] as const) {
    if (!item) continue;
    if (!channels.some((c) => c.id === item.channelId && c.type === "text"))
      return t("Choose a channel for {key}.", { key });
    if (!item.title.trim()) return t("Enter a title for {key}.", { key });
  }
}

export function Community({
  data,
  t,
  roles,
  plan,
  id,
  verification,
}: Props & { roles: boolean; verification: boolean }) {
  const [config, set] = useState(data.community);
  const error = issue({ data, t, config });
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
        <Verification {...{ config, set, data, id, t }} />
      ) : roles ? (
        <Roles {...{ data, t, config, set }} />
      ) : (
        <Notices {...{ data, t, config, set }} />
      )}
      <SaveBar t={t} dirty={dirty} error={error} discard={() => set(data.community)} />
      {!roles && <p className="text-muted text-xs">{t("Join and leave events require the Server Members Intent.")}</p>}
    </form>
  );
}

function Roles({ data, t, config, set }: Editor) {
  const panel = config.panels[0];
  const choices = data.roles.filter((r) => data.assignable.includes(r.id!));
  const update = (value: Partial<Panel>) => {
    if (panel) set({ ...config, panels: [{ ...panel, ...value }] });
  };
  return (
    <div className="role-settings">
      <label className="setting-row">
        <span>
          <strong>{t("Role on join")}</strong>
          <small>{t("Automatically give this role to every new member.")}</small>
        </span>
        <select
          value={config.joinRole ?? ""}
          onChange={(e) => set({ ...config, joinRole: e.target.value || undefined })}
        >
          <option value="">{t("None")}</option>
          {config.joinRole && !data.assignable.includes(config.joinRole) && (
            <option disabled value={config.joinRole}>
              {t("Unavailable")} · {config.joinRole}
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
          <strong>{t("Self-assignable roles")}</strong>
          <small>{t("Post a panel where members can add or remove their own roles.")}</small>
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
                      title: t("Choose a role"),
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
        {t("Privileged and ticket staff roles are excluded. Check private channel access before assigning roles.")}
      </p>
      {panel && (
        <div className="split">
          <Group title={t("Role panel")} description={t("The message members use to pick roles.")}>
            <label>
              {t("Channel")}
              <Channel {...{ data, t }} value={panel.channelId} change={(channelId) => update({ channelId })} />
            </label>
            <label>
              {t("Title")}
              <input required maxLength={256} value={panel.title} onChange={(e) => update({ title: e.target.value })} />
            </label>
            <MessageText
              label={t("Description")}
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
                    {style === "buttons" ? t("Buttons") : t("Menu")}
                  </button>
                ))}
              </div>
              <span className="text-muted">
                {panel.roleIds.length} / {roleLimit(panel.style)}
              </span>
            </div>
            <RolePicker {...{ panel, choices, t, update }} />
          </Group>
          <aside className="live-preview">
            <RolePreview {...{ panel, choices, t }} />
          </aside>
        </div>
      )}
    </div>
  );
}

type Picker = { panel: Panel; choices: Props["data"]["roles"]; t: T };
function RolePicker({ panel, choices, t, update }: Picker & { update: (patch: Partial<Panel>) => void }) {
  const [query, filter] = useState("");
  const rows = choices.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));
  const remove = (id: string) => update({ roleIds: panel.roleIds.filter((v) => v !== id) });
  return (
    <div className="space-y-2">
      {choices.length > 5 && (
        <input
          type="search"
          aria-label={t("Search roles")}
          placeholder={t("Search roles")}
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
      )}
      {panel.roleIds
        .filter((id) => !choices.some((r) => r.id === id))
        .map((id) => (
          <button type="button" className="link block" key={id} onClick={() => remove(id)}>
            {t("Remove unavailable role")} · {id}
          </button>
        ))}
      <div className="checklist">
        {!rows.length && <p className="p-3 text-muted">{t("No matching roles")}</p>}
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

function RolePreview({ panel, choices, t }: Picker) {
  const labels = panel.roleIds.map((id) => choices.find((r) => r.id === id)?.name ?? id);
  return (
    <Group title={t("Discord preview")}>
      <div className="rounded-lg p-4" style={{ background: D.bg }}>
        <BotMessage time={t("Preview")}>
          <Embed color={D.sidebar} title={panel.title} description={panel.description} />
          {labels.length === 0 ? (
            <p>{t("Selected roles will appear here.")}</p>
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
function Notices({ data, t, config, set }: Editor) {
  const [event, choose] = useState<"welcome" | "leave" | "dm">("welcome");
  const note = config[event];
  const patch = (delta: Partial<NonNullable<Config["welcome"]>>) => set({ ...config, [event]: { ...note, ...delta } });

  return (
    <>
      <div className="switcher">
        {(["welcome", "leave", "dm"] as const).map((k) => (
          <button type="button" key={k} aria-pressed={event === k} onClick={() => choose(k)}>
            {k === "dm" ? t("Welcome DM") : k === "welcome" ? t("Joined") : t("Left")}
            {config[k] && <span className="on-dot" aria-label={t("On")} />}
          </button>
        ))}
      </div>
      <label className="setting-row">
        <span>
          <strong>{t("Send notification")}</strong>
          <small>
            {event === "dm"
              ? t("Send a direct message to each new member.")
              : event === "welcome"
                ? t("Announce new members in a channel.")
                : t("Announce departures in a channel.")}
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
                    title: event !== "leave" ? t("Welcome, {user}") : t("{user} left"),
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
          <Group title={t("Message")}>
            {"channelId" in note && (
              <label>
                {t("Channel")}
                <Channel
                  data={data}
                  t={t}
                  value={String(note.channelId)}
                  change={(channelId) => patch({ channelId })}
                />
              </label>
            )}
            <label>
              {t("Title")}
              <input required maxLength={256} value={note.title} onChange={(e) => patch({ title: e.target.value })} />
            </label>
            <MessageText
              label={t("Message")}
              limit={3500}
              value={note.description}
              change={(description) => patch({ description })}
            />
            <p className="text-muted text-xs">
              {t("Placeholders:")} <code>{"{user}"}</code> {t("member")} · <code>{"{server}"}</code> {t("server")} ·{" "}
              <code>{"{count}"}</code> {t("member count")}
            </p>
            <details className="more-options" open={!!(note.image || note.link)}>
              <summary>{t("Image, link and color")}</summary>
              <label>
                {t("Image URL")}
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
                  onChange={(e) => patch({ link: e.target.checked ? { label: t("Learn more"), url: "" } : undefined })}
                />
                {t("Link button")}
              </label>
              {note.link && (
                <>
                  <label>
                    {t("Button label")}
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
                {t("Color")}{" "}
                <input type="color" value={note.color} onChange={(e) => patch({ color: e.target.value })} />
              </label>
            </details>
          </Group>
          <div className="live-preview min-w-0">
            <Group title={t("Discord preview")}>
              <div className="rounded-lg p-4" style={{ background: D.bg }}>
                <BotMessage time={t("Preview")}>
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
