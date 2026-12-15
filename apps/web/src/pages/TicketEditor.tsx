import { useGuildReads } from "./dashboard/reads";
import { ChannelPicker } from "./dashboard/Channels";
import { type ManagementData, guildApi, ApiError, type TicketSettings } from "../api";
import { MessageText } from "../components/MessageText";
import { Questions } from "./TicketForms";
import { useState } from "react";
import {
  actions,
  buttonDefault,
  buttonStyles,
  renderText,
  surfaces,
  type ButtonStyleName,
  type Surface,
  type Template,
} from "../../../../packages/core/src/modules/templates";
import { BotMessage, Buttons, D, DButton, Embed } from "../components/discord";
import { Button } from "../components/ui";
import { Checklist, Group } from "./dashboard/Fields";
import { languageOptions } from "../components/LanguageSelect";
import { useCatalog, useI18n, type Lang, type T } from "../i18n";

const titles = ["Welcome", "Staff", "Resolution", "Closed", "Log", "Rating DM"] as const;
type Save = (value: TicketSettings) => void;
type Option = { id: string; name: string; label: string; style: ButtonStyleName };
type Edit = Partial<Pick<Option, "label" | "style">>;

const createKey = () => crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36);

function fresh(t: T): TicketSettings {
  return {
    language: t.lang,
    types: [{ key: "support", label: t("Contact"), category: "", staffRoles: [""] }],
    panels: [{ key: "main", title: t("Support"), channel: "", types: ["support"] }],
  };
}

function problem(config: TicketSettings, t: T) {
  for (const p of config.panels) {
    if (!p.title.trim()) return t("Enter a title for each panel.");
    if (!p.channel) return t("Choose a channel for panel “{title}”.", { title: p.title });
  }
  for (const type of config.types.filter((x) => config.panels.some((p) => p.types.includes(x.key)))) {
    if (!type.label.trim()) return t("Enter a label for each request type.");
    if (type.mode === "thread" ? !type.parentChannel : !type.category)
      return t("Choose where “{label}” tickets open.", { label: type.label });
    if (!type.staffRoles.some(Boolean))
      return t("Choose at least one staff role for “{label}”.", { label: type.label });
  }
}

export function TicketEditor({ id, onPlan }: { id: string; onPlan: (id: string) => void }) {
  const { t } = useI18n();

  const [data, load] = useState<ManagementData>();
  const [config, set] = useState<TicketSettings>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const client = guildApi(id);
  const { management } = useGuildReads();
  const run = async (task: () => Promise<void>) => {
    fail("");
    wait(true);
    try {
      await task();
    } catch (e) {
      fail(
        e instanceof ApiError && e.status === 400
          ? t("Check fields") + " " + e.message
          : e instanceof ApiError && e.status === 429
            ? t("Too many requests. Try again in a minute.")
            : t("Could not load this. Please try again later."),
      );
    } finally {
      wait(false);
    }
  };
  if (!config)
    return (
      <div className="panel p-5 space-y-3">
        <p className="text-muted">
          {t(
            "Set up the intake panel, request types, staff roles and bot replies. You can also ask your AI to create a support desk.",
          )}
        </p>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const [v, info] = await Promise.all([client.tickets(), management.get(undefined).catch(() => undefined)]);
              load(info);
              set(v ?? fresh(t));
            })
          }
        >
          {busy ? t("Loading…") : t("Open settings")}
        </Button>
        {error && (
          <p role="alert" className="notice danger">
            {error}
          </p>
        )}
      </div>
    );
  const issue = problem(config, t);
  return (
    <form
      className="manage grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          const result = await client.planTickets(config);
          set(undefined);
          onPlan(result.operationId);
        });
      }}
    >
      <Fields data={data} config={config} save={set} />
      {error && (
        <p role="alert" className="notice danger">
          {error}
        </p>
      )}
      <div className="pending-bar">
        <span role="status" className={issue ? "text-warn" : undefined}>
          {issue ?? t("Review and apply the plan to update Discord")}
        </span>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => set(undefined)}>
          {t("Close")}
        </Button>
        <Button disabled={busy || !!issue}>{busy ? t("Preparing…") : t("Review changes")}</Button>
      </div>
    </form>
  );
}

function Fields({ config, save, data }: { data?: ManagementData; config: TicketSettings; save: Save }) {
  const { t } = useI18n();
  const language = config.language ?? t.lang;
  const shared = useCatalog(language);
  const [key, choose] = useState<Surface | "panel">(config.panels.length ? "panel" : "ticket");
  const [index, select] = useState(0);
  const panel = config.panels[index];
  const panelTypes = panel?.types.map((id) => config.types.find((x) => x.key === id)!) ?? [];
  const view: Template = key === "panel" ? panel! : (config.templates?.[key] ?? {});
  const updatePanel = (patch: Partial<TicketSettings["panels"][number]>) =>
    save({ ...config, panels: config.panels.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
  const update = (patch: Template) => {
    if (key === "panel") updatePanel({ ...patch, title: patch.title ?? panel!.title });
    else save({ ...config, templates: { ...config.templates, [key]: { ...view, ...patch } } });
  };
  const editType = (id: string, patch: Partial<TicketSettings["types"][number]>) =>
    save({ ...config, types: config.types.map((x) => (x.key === id ? { ...x, ...patch } : x)) });
  const buttons: Option[] =
    key === "panel"
      ? panelTypes.map((entry) => ({
          id: entry.key,
          name: entry.key,
          label: entry.label,
          style: entry.buttonStyle ?? "primary",
        }))
      : actions[key].map((id) => {
          const base = buttonDefault(id, shared);
          const edit = view.buttons?.[id];
          return {
            id,
            name: buttonDefault(id, t).label,
            label: edit?.label ?? base.label,
            style: edit?.style ?? base.style,
          };
        });
  const changeButton = (id: string, patch: Edit) => {
    if (key === "panel") {
      editType(id, patch.style ? { buttonStyle: patch.style } : { label: patch.label });
    } else {
      update({ buttons: { ...view.buttons, [id]: { ...view.buttons?.[id], ...patch } } });
    }
  };
  const caption = key === "panel" ? t("Panel") : t(titles[surfaces.indexOf(key)]!);
  const vars = {
    user: "@sora",
    type: (panelTypes[0] ?? config.types[0]!).label,
    status: "waiting",
    number: "#0042",
    details: t("Ticket details"),
  };
  const selectMenu = key === "panel" && panel?.style === "select";
  return (
    <div className="split">
      <div className="stack">
        <Group
          title={t("Message to edit")}
          description={t("Switch between intake panels and the messages the bot sends in tickets.")}
        >
          <label>
            {t("Language of ticket messages")}
            <select value={language} onChange={(e) => save({ ...config, language: e.target.value as Lang })}>
              {languageOptions}
            </select>
          </label>
          <select
            aria-label={t("Message to edit")}
            value={key === "panel" ? String(index) : key}
            onChange={(e) => {
              const value = e.target.value;
              if (/^\d+$/.test(value)) {
                choose("panel");
                select(Number(value));
              } else choose(value as Surface);
            }}
          >
            <optgroup label={t("Intake panels")}>
              {config.panels.map((p, i) => (
                <option key={p.key} value={i}>
                  {t("Panel")} {i + 1} · {p.title}
                </option>
              ))}
            </optgroup>
            <optgroup label={t("Ticket messages")}>
              {surfaces.map((s, i) => (
                <option key={s} value={s}>
                  {t(titles[i]!)}
                </option>
              ))}
            </optgroup>
          </select>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              type="button"
              disabled={config.panels.length >= 10}
              onClick={() => {
                const entry = { ...fresh(t).panels[0]!, key: "panel-" + createKey(), types: [config.types[0]!.key] };
                save({ ...config, panels: [...config.panels, entry] });
                select(config.panels.length);
                choose("panel");
              }}
            >
              {t("Add panel")}
            </Button>
            {key === "panel" && panel && (
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => {
                  save({ ...config, panels: config.panels.filter((p) => p !== panel) });
                  select(0);
                  if (config.panels.length === 1) choose("ticket");
                }}
              >
                {t("Remove this panel")}
              </Button>
            )}
          </div>
        </Group>
        {key === "panel" && panel && (
          <PanelFields {...{ data, config, panel, save, updatePanel, editType, panelTypes }} />
        )}
        <Group
          title={t("Appearance")}
          description={
            key !== "panel" ? t("Blank uses the default. Include {details} to keep the original content.") : undefined
          }
        >
          <label>
            {t("Title")}
            <input
              required={key === "panel"}
              maxLength={256}
              value={view.title ?? ""}
              placeholder={caption}
              onChange={(e) => update({ title: key === "panel" ? e.target.value : e.target.value || undefined })}
            />
          </label>
          <MessageText
            label={t("Body")}
            limit={4000}
            value={view.description ?? ""}
            change={(description) => update({ description: description || undefined })}
          />
          {key !== "panel" && (
            <p className="text-xs text-muted">
              {t("Placeholders:")} <code>{"{user} {type} {number} {status} {details}"}</code>
            </p>
          )}
          <label className="inline-color">
            {t("Color")}
            <input
              type="color"
              value={"#" + (view.color ?? "1f8a5b").replace("#", "")}
              onChange={(e) => update({ color: e.target.value })}
            />
          </label>
          {buttons.length > 0 && (
            <div className="grid w-full gap-3">
              <span className="font-medium">{selectMenu ? t("Option labels") : t("Buttons")}</span>
              {buttons.map((b) => (
                <div key={b.id} className="button-edit">
                  <label>
                    <small className="text-muted">{b.name}</small>
                    <input
                      required
                      maxLength={80}
                      value={b.label}
                      onChange={(e) => changeButton(b.id, { label: e.target.value })}
                    />
                  </label>
                  {!selectMenu && (key === "panel" || b.id !== "link") && (
                    <label>
                      <small className="text-muted">{t("Style")}</small>
                      <select
                        value={b.style}
                        onChange={(e) => changeButton(b.id, { style: e.target.value as ButtonStyleName })}
                      >
                        {buttonStyles.map((s, i) => (
                          <option key={s} value={s}>
                            {t((["Blue", "Gray", "Green", "Red"] as const)[i]!)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              ))}
            </div>
          )}
        </Group>
      </div>
      <div className="live-preview">
        <Group title={t("Discord preview")}>
          <div className="min-w-0 [overflow-wrap:anywhere] rounded-lg p-4" style={{ background: D.bg }}>
            <BotMessage time={t("Sample preview")}>
              <Embed
                title={key === "panel" ? view.title : renderText(view.title ?? caption, vars, 256)}
                description={
                  key === "panel" ? view.description : renderText(view.description ?? "{details}", vars, 4096)
                }
                color={"#" + (view.color ?? "1f8a5b").replace("#", "")}
              />
              {selectMenu ? (
                <p>{buttons.map((b) => b.label).join(" / ")}</p>
              ) : (
                <Buttons>
                  {buttons.map((b) => (
                    <DButton key={b.id} style={b.style}>
                      {b.label}
                    </DButton>
                  ))}
                </Buttons>
              )}
            </BotMessage>
          </div>
        </Group>
      </div>
    </div>
  );
}

type TicketType = TicketSettings["types"][number];
type Panel = TicketSettings["panels"][number];
function PanelFields({
  data,
  config,
  save,
  panel,
  updatePanel,
  editType,
  panelTypes,
}: {
  data?: ManagementData;
  config: TicketSettings;
  save: Save;
  panel: Panel;
  updatePanel: (patch: Partial<Panel>) => void;
  editType: (key: string, patch: Partial<TicketType>) => void;
  panelTypes: TicketType[];
}) {
  const { t } = useI18n();
  return (
    <>
      <Group title={t("Intake panel")} description={t("Where the panel is posted and which request types it offers.")}>
        <label>
          {t("Channel")}
          {data ? (
            <ChannelPicker data={data} t={t} value={panel.channel} change={(channel) => updatePanel({ channel })} />
          ) : (
            <input required value={panel.channel} onChange={(e) => updatePanel({ channel: e.target.value })} />
          )}
        </label>
        <label>
          {t("Layout")}
          <select
            value={panel.style ?? "buttons"}
            onChange={(e) => updatePanel({ style: e.target.value === "buttons" ? "buttons" : "select" })}
          >
            <option value="buttons">{t("Buttons")}</option>
            <option value="select">{t("Select menu")}</option>
          </select>
        </label>
        <fieldset className="grid w-full gap-2">
          <legend className="mb-2 font-medium">{t("Request types on this panel")}</legend>
          <div className="checklist">
            {config.types.map((x) => (
              <label className="check" key={x.key}>
                <input
                  type="checkbox"
                  checked={panel.types.includes(x.key)}
                  disabled={panel.types.length === 1 && panel.types.includes(x.key)}
                  onChange={(e) =>
                    updatePanel({
                      types: e.target.checked ? [...panel.types, x.key] : panel.types.filter((k) => k !== x.key),
                    })
                  }
                />
                {x.label}
              </label>
            ))}
          </div>
          <Button
            className="justify-self-start"
            type="button"
            variant="secondary"
            size="sm"
            disabled={config.types.length >= 25}
            onClick={() => {
              const entry = { ...fresh(t).types[0]!, key: "type-" + createKey() };
              save({
                ...config,
                types: [...config.types, entry],
                panels: config.panels.map((p) => (p === panel ? { ...p, types: [...p.types, entry.key] } : p)),
              });
            }}
          >
            {t("Add type")}
          </Button>
        </fieldset>
      </Group>
      {panelTypes.map((type) => (
        <Group
          key={type.key}
          title={
            <>
              {type.label} <span className="font-normal text-muted">· {type.key}</span>
            </>
          }
          description={t("Questions and staff are shared by every panel using this type.")}
        >
          <label>
            {t("Label")}
            <input
              required
              maxLength={80}
              value={type.label}
              onChange={(e) => editType(type.key, { label: e.target.value })}
            />
          </label>
          <label>
            {t("Where tickets open")}
            <select
              value={type.mode ?? "channel"}
              onChange={(e) => editType(type.key, { mode: e.target.value as TicketType["mode"] })}
            >
              <option value="channel">{t("New channel in a category")}</option>
              <option value="thread">{t("Private thread in a channel")}</option>
            </select>
          </label>
          {type.mode === "thread" ? (
            <label>
              {t("Parent channel")}
              {data ? (
                <ChannelPicker
                  data={data}
                  t={t}
                  value={type.parentChannel ?? ""}
                  change={(parentChannel) => editType(type.key, { parentChannel })}
                />
              ) : (
                <input
                  required
                  value={type.parentChannel ?? ""}
                  onChange={(e) => editType(type.key, { parentChannel: e.target.value })}
                />
              )}
            </label>
          ) : (
            <label>
              {t("Category")}
              {data ? (
                <select
                  required
                  value={data.categories.some((c) => c.id === type.category) ? type.category : ""}
                  onChange={(e) => editType(type.key, { category: e.target.value })}
                >
                  <option value="" disabled>
                    {t("Select a category")}
                  </option>
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={type.category ?? ""}
                  onChange={(e) => editType(type.key, { category: e.target.value })}
                />
              )}
            </label>
          )}
          <div className="grid w-full gap-2">
            <span className="font-medium">{t("Staff roles")}</span>
            <small className="text-muted">{t("Members with these roles can see and handle tickets.")}</small>
            {data ? (
              <Checklist
                items={data.roles.filter((r) => r.name !== "@everyone").map((r) => ({ id: r.id!, name: r.name }))}
                selected={type.staffRoles.filter(Boolean)}
                change={(staffRoles) => editType(type.key, { staffRoles })}
              />
            ) : (
              <input
                required
                value={type.staffRoles.join(",")}
                onChange={(e) => editType(type.key, { staffRoles: e.target.value.split(",").map((r) => r.trim()) })}
              />
            )}
          </div>
          <label>
            {t("Welcome message")}
            <textarea
              maxLength={1000}
              value={type.welcomeMessage ?? ""}
              onChange={(e) => editType(type.key, { welcomeMessage: e.target.value || undefined })}
            />
          </label>
          <Questions type={type} save={(patch) => editType(type.key, patch)} />
        </Group>
      ))}
    </>
  );
}
