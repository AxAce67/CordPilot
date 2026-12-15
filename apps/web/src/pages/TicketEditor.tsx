import { useGuildReads } from "./dashboard/reads";
import { ChannelPicker } from "./dashboard/Channels";
import type { ManagementData } from "../api";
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
import { guildApi, ApiError, type TicketSettings } from "../api";
import { BotMessage, Buttons, D, DButton, Embed } from "../components/discord";
import { Button } from "../components/ui";
import { Checklist, Group } from "./dashboard/Fields";
import { useI18n } from "../i18n";

const titles = {
  ja: ["案内", "スタッフ操作", "解決確認", "終了", "ログ", "評価DM"],
  en: ["Welcome", "Staff", "Resolution", "Closed", "Log", "Rating DM"],
};
type Save = (value: TicketSettings) => void;
type Option = { id: string; name: string; label: string; style: ButtonStyleName };
type Edit = Partial<Pick<Option, "label" | "style">>;

const createKey = () => crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36);

function fresh(ja: boolean): TicketSettings {
  return {
    language: ja ? "ja" : "en",
    types: [{ key: "support", label: ja ? "問い合わせ" : "Contact", category: "", staffRoles: [""] }],
    panels: [{ key: "main", title: ja ? "サポート" : "Support", channel: "", types: ["support"] }],
  };
}

function problem(config: TicketSettings, ja: boolean) {
  for (const p of config.panels) {
    if (!p.title.trim()) return ja ? "受付のタイトルを入力してください。" : "Enter a title for each panel.";
    if (!p.channel)
      return ja ? `受付「${p.title}」の投稿先チャンネルを選んでください。` : `Choose a channel for panel “${p.title}”.`;
  }
  for (const t of config.types.filter((t) => config.panels.some((p) => p.types.includes(t.key)))) {
    if (!t.label.trim())
      return ja ? "問い合わせの種類に表示名を入力してください。" : "Enter a label for each request type.";
    if (t.mode === "thread" ? !t.parentChannel : !t.category)
      return ja
        ? `「${t.label}」の${t.mode === "thread" ? "スレッドを作るチャンネル" : "作成先カテゴリ"}を選んでください。`
        : `Choose where “${t.label}” tickets open.`;
    if (!t.staffRoles.some(Boolean))
      return ja
        ? `「${t.label}」の担当ロールを1つ以上選んでください。`
        : `Choose at least one staff role for “${t.label}”.`;
  }
}

export function TicketEditor({ id, onPlan }: { id: string; onPlan: (id: string) => void }) {
  const { lang, t } = useI18n();
  const ja = lang === "ja";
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
          ? t("common.fields") + " " + e.message
          : e instanceof ApiError && e.status === 429
            ? t("common.rateLimit")
            : t("common.error"),
      );
    } finally {
      wait(false);
    }
  };
  if (!config)
    return (
      <div className="panel p-5 space-y-3">
        <p className="text-muted">
          {ja
            ? "受付パネル、問い合わせの種類、担当ロール、Botの返信文を設定します。AIに「問い合わせ窓口を作って」と頼んで作ることもできます。"
            : "Set up the intake panel, request types, staff roles and bot replies. You can also ask your AI to create a support desk."}
        </p>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const [v, info] = await Promise.all([client.tickets(), management.get(undefined).catch(() => undefined)]);
              load(info);
              set(v ?? fresh(ja));
            })
          }
        >
          {busy ? (ja ? "読み込み中…" : "Loading…") : ja ? "設定を開く" : "Open settings"}
        </Button>
        {error && (
          <p role="alert" className="notice danger">
            {error}
          </p>
        )}
      </div>
    );
  const issue = problem(config, ja);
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
          {issue ??
            (ja ? "変更案を確認して適用すると、Discordに反映されます" : "Review and apply the plan to update Discord")}
        </span>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => set(undefined)}>
          {ja ? "閉じる" : "Close"}
        </Button>
        <Button disabled={busy || !!issue}>
          {busy ? (ja ? "作成中…" : "Preparing…") : ja ? "変更案を確認" : "Review changes"}
        </Button>
      </div>
    </form>
  );
}

function Fields({ config, save, data }: { data?: ManagementData; config: TicketSettings; save: Save }) {
  const { lang } = useI18n();
  const ja = lang === "ja";
  const [key, choose] = useState<Surface | "panel">(config.panels.length ? "panel" : "ticket");
  const [index, select] = useState(0);
  const panel = config.panels[index];
  const panelTypes = panel?.types.map((id) => config.types.find((t) => t.key === id)!) ?? [];
  const view: Template = key === "panel" ? panel! : (config.templates?.[key] ?? {});
  const updatePanel = (patch: Partial<TicketSettings["panels"][number]>) =>
    save({ ...config, panels: config.panels.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
  const update = (patch: Template) => {
    if (key === "panel") updatePanel({ ...patch, title: patch.title ?? panel!.title });
    else save({ ...config, templates: { ...config.templates, [key]: { ...view, ...patch } } });
  };
  const editType = (id: string, patch: Partial<TicketSettings["types"][number]>) =>
    save({ ...config, types: config.types.map((t) => (t.key === id ? { ...t, ...patch } : t)) });
  const buttons: Option[] =
    key === "panel"
      ? panelTypes.map((entry) => ({
          id: entry.key,
          name: entry.key,
          label: entry.label,
          style: entry.buttonStyle ?? "primary",
        }))
      : actions[key].map((id) => {
          const base = buttonDefault(id, config.language ?? lang);
          const edit = view.buttons?.[id];
          return {
            id,
            name: buttonDefault(id, lang).label,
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
  const caption = key === "panel" ? (ja ? "受付" : "Panel") : titles[lang][surfaces.indexOf(key)]!;
  const vars = {
    user: "@sora",
    type: (panelTypes[0] ?? config.types[0]!).label,
    status: "waiting",
    number: "#0042",
    details: ja ? "チケットの詳細" : "Ticket details",
  };
  const selectMenu = key === "panel" && panel?.style === "select";
  return (
    <div className="split">
      <div className="stack">
        <Group
          title={ja ? "編集するメッセージ" : "Message to edit"}
          description={
            ja
              ? "受付パネルと、チケットの中でBotが送るメッセージを切り替えて編集します。"
              : "Switch between intake panels and the messages the bot sends in tickets."
          }
        >
          <select
            aria-label={ja ? "編集するメッセージ" : "Message to edit"}
            value={key === "panel" ? String(index) : key}
            onChange={(e) => {
              const value = e.target.value;
              if (/^\d+$/.test(value)) {
                choose("panel");
                select(Number(value));
              } else choose(value as Surface);
            }}
          >
            <optgroup label={ja ? "受付パネル" : "Intake panels"}>
              {config.panels.map((p, i) => (
                <option key={p.key} value={i}>
                  {ja ? "受付" : "Panel"} {i + 1} · {p.title}
                </option>
              ))}
            </optgroup>
            <optgroup label={ja ? "チケット内のメッセージ" : "Ticket messages"}>
              {surfaces.map((s, i) => (
                <option key={s} value={s}>
                  {titles[lang][i]}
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
                const entry = { ...fresh(ja).panels[0]!, key: "panel-" + createKey(), types: [config.types[0]!.key] };
                save({ ...config, panels: [...config.panels, entry] });
                select(config.panels.length);
                choose("panel");
              }}
            >
              {ja ? "受付を追加" : "Add panel"}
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
                {ja ? "この受付を削除" : "Remove this panel"}
              </Button>
            )}
          </div>
        </Group>
        {key === "panel" && panel && (
          <PanelFields {...{ data, config, panel, save, updatePanel, editType, panelTypes }} />
        )}
        <Group
          title={ja ? "見た目" : "Appearance"}
          description={
            key !== "panel"
              ? ja
                ? "空欄なら既定の文になります。元の内容を残すには {details} を含めてください。"
                : "Blank uses the default. Include {details} to keep the original content."
              : undefined
          }
        >
          <label>
            {ja ? "タイトル" : "Title"}
            <input
              required={key === "panel"}
              maxLength={256}
              value={view.title ?? ""}
              placeholder={caption}
              onChange={(e) => update({ title: key === "panel" ? e.target.value : e.target.value || undefined })}
            />
          </label>
          <MessageText
            label={ja ? "本文" : "Description"}
            limit={4000}
            value={view.description ?? ""}
            change={(description) => update({ description: description || undefined })}
          />
          {key !== "panel" && (
            <p className="text-xs text-muted">
              {ja ? "使える置き換え: " : "Placeholders: "}
              <code>{"{user} {type} {number} {status} {details}"}</code>
            </p>
          )}
          <label className="inline-color">
            {ja ? "色" : "Color"}
            <input
              type="color"
              value={"#" + (view.color ?? "1f8a5b").replace("#", "")}
              onChange={(e) => update({ color: e.target.value })}
            />
          </label>
          {buttons.length > 0 && (
            <div className="grid w-full gap-3">
              <span className="font-medium">
                {selectMenu ? (ja ? "選択肢の表示名" : "Option labels") : ja ? "ボタン" : "Buttons"}
              </span>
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
                      <small className="text-muted">{ja ? "色" : "Style"}</small>
                      <select
                        value={b.style}
                        onChange={(e) => changeButton(b.id, { style: e.target.value as ButtonStyleName })}
                      >
                        {buttonStyles.map((s, i) => (
                          <option key={s} value={s}>
                            {ja ? ["青", "グレー", "緑", "赤"][i] : s}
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
        <Group title={ja ? "Discordでの表示" : "Discord preview"}>
          <div className="min-w-0 [overflow-wrap:anywhere] rounded-lg p-4" style={{ background: D.bg }}>
            <BotMessage time={ja ? "プレビュー例" : "Sample preview"}>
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
  const ja = useI18n().lang === "ja";
  return (
    <>
      <Group
        title={ja ? "受付の設定" : "Intake panel"}
        description={
          ja
            ? "受付パネルを置くチャンネルと、選べる問い合わせの種類です。"
            : "Where the panel is posted and which request types it offers."
        }
      >
        <label>
          {ja ? "投稿先チャンネル" : "Channel"}
          {data ? (
            <ChannelPicker data={data} ja={ja} value={panel.channel} change={(channel) => updatePanel({ channel })} />
          ) : (
            <input required value={panel.channel} onChange={(e) => updatePanel({ channel: e.target.value })} />
          )}
        </label>
        <label>
          {ja ? "選び方" : "Layout"}
          <select
            value={panel.style ?? "buttons"}
            onChange={(e) => updatePanel({ style: e.target.value === "buttons" ? "buttons" : "select" })}
          >
            <option value="buttons">{ja ? "ボタン" : "Buttons"}</option>
            <option value="select">{ja ? "選択メニュー" : "Select menu"}</option>
          </select>
        </label>
        <fieldset className="grid w-full gap-2">
          <legend className="mb-2 font-medium">
            {ja ? "表示する問い合わせの種類" : "Request types on this panel"}
          </legend>
          <div className="checklist">
            {config.types.map((t) => (
              <label className="check" key={t.key}>
                <input
                  type="checkbox"
                  checked={panel.types.includes(t.key)}
                  disabled={panel.types.length === 1 && panel.types.includes(t.key)}
                  onChange={(e) =>
                    updatePanel({
                      types: e.target.checked ? [...panel.types, t.key] : panel.types.filter((k) => k !== t.key),
                    })
                  }
                />
                {t.label}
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
              const entry = { ...fresh(ja).types[0]!, key: "type-" + createKey() };
              save({
                ...config,
                types: [...config.types, entry],
                panels: config.panels.map((p) => (p === panel ? { ...p, types: [...p.types, entry.key] } : p)),
              });
            }}
          >
            {ja ? "種類を追加" : "Add type"}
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
          description={
            ja
              ? "質問と担当は、この種類を使うすべての受付で共通です。"
              : "Questions and staff are shared by every panel using this type."
          }
        >
          <label>
            {ja ? "表示名" : "Label"}
            <input
              required
              maxLength={80}
              value={type.label}
              onChange={(e) => editType(type.key, { label: e.target.value })}
            />
          </label>
          <label>
            {ja ? "問い合わせの場所" : "Where tickets open"}
            <select
              value={type.mode ?? "channel"}
              onChange={(e) => editType(type.key, { mode: e.target.value as TicketType["mode"] })}
            >
              <option value="channel">{ja ? "カテゴリに専用チャンネルを作る" : "New channel in a category"}</option>
              <option value="thread">
                {ja ? "チャンネル内に非公開スレッドを作る" : "Private thread in a channel"}
              </option>
            </select>
          </label>
          {type.mode === "thread" ? (
            <label>
              {ja ? "スレッドを作るチャンネル" : "Parent channel"}
              {data ? (
                <ChannelPicker
                  data={data}
                  ja={ja}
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
              {ja ? "作成先カテゴリ" : "Category"}
              {data ? (
                <select
                  required
                  value={data.categories.some((c) => c.id === type.category) ? type.category : ""}
                  onChange={(e) => editType(type.key, { category: e.target.value })}
                >
                  <option value="" disabled>
                    {ja ? "カテゴリを選択" : "Select a category"}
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
            <span className="font-medium">{ja ? "担当ロール" : "Staff roles"}</span>
            <small className="text-muted">
              {ja
                ? "選んだロールのメンバーがチケットを見て対応できます。"
                : "Members with these roles can see and handle tickets."}
            </small>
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
            {ja ? "最初の案内文" : "Welcome message"}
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
