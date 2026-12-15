import { ask } from "../../components/confirm";
import { ChevronRight } from "lucide-react";
import { useServers } from "./reads";
import { stableStringify } from "../../../../../packages/core/src/util";
import { useEffect, useState } from "react";
import { guildApi, type ManagementData } from "../../api";
import { Button } from "../../components/ui";
import { Group, type Props } from "./Fields";
type Structure = Pick<ManagementData, "roles" | "categories" | "channels">;
type Entry = { id: string; created: string; slot: string };
function flatten(s: Structure) {
  return [...s.roles, ...s.channels, ...s.categories, ...s.categories.flatMap((c) => c.channels ?? [])];
}
function copy(s: Structure, template: boolean, keep?: Set<string | undefined>): Structure {
  return JSON.parse(
    JSON.stringify(s, (k, v) => {
      if (k === "id" && (template || (keep && !keep.has(v)))) return undefined;
      if (template && k === "overwrites") return v.filter((o: { target: string }) => !o.target.startsWith("member:"));
      return v;
    }),
  );
}
function Restore({ t, plan, data, source, template }: Props & { source: Structure; template: boolean }) {
  const items = flatten(source);
  const live = flatten(data);
  const signature = (x: (typeof items)[number]) =>
    ("permissions" in x ? "role" : "type" in x ? "channel" : "category") + ":" + x.name;
  const byId = new Map(live.map((x) => [x.id, x]));
  const byName = new Map(live.map((x) => [signature(x), x]));
  function describe(item: (typeof items)[number]) {
    const current = (!template && item.id ? byId.get(item.id) : undefined) ?? byName.get(signature(item));
    if (!current) return t("New");
    const changed = Object.keys(item).filter(
      (k) =>
        k !== "id" &&
        k !== "channels" &&
        stableStringify(Reflect.get(item, k)) !== stableStringify(Reflect.get(current, k)),
    );
    if (!changed.length) return t("Existing match");
    return t("Changes: {items}", { items: changed.join(", ") });
  }
  const [selected, set] = useState(() => new Set(items));
  const filter = (x: (typeof items)[number]) => selected.has(x);
  const preview = () => {
    const categories = source.categories
      .filter((c) => filter(c) || c.channels?.some(filter))
      .map((c) => {
        const channels = c.channels?.filter(filter);
        const parent = (!template && c.id ? byId.get(c.id) : undefined) ?? byName.get(signature(c));
        return filter(c) || !parent ? { ...c, channels } : { id: parent.id, name: parent.name, channels };
      });
    const spec = { roles: source.roles.filter(filter), categories, channels: source.channels.filter(filter) };
    plan(copy(spec, template, new Set(byId.keys())));
  };
  const groups = [
    { title: t("Roles"), rows: source.roles },
    { title: t("Channels"), rows: source.channels },
    ...source.categories.map((c) => ({ title: c.name, rows: [c, ...(c.channels ?? [])] })),
  ];
  return (
    <Group
      title={t("Choose items to restore")}
      description={t(
        "Match by ID or name, including required parent categories. Review permissions and changes on the next screen.",
      )}
    >
      <label className="check">
        <input
          type="checkbox"
          checked={selected.size === items.length}
          onChange={(e) => set(new Set(e.target.checked ? items : []))}
        />
        {t("Select all")} · {selected.size}/{items.length}
      </label>
      <div className="max-h-80 overflow-y-auto space-y-4">
        {groups.map(
          (g, i) =>
            g.rows.length > 0 && (
              <div key={i}>
                <strong>{g.title}</strong>
                {g.rows.map((r, j) => (
                  <label className="block py-1" key={j}>
                    <input
                      type="checkbox"
                      checked={filter(r)}
                      onChange={(e) => {
                        const next = new Set(selected);
                        if (e.target.checked) next.add(r);
                        else next.delete(r);
                        set(next);
                      }}
                    />
                    {r.name} <small className="text-muted ml-1">{describe(r)}</small>
                  </label>
                ))}
              </div>
            ),
        )}
      </div>
      <Button disabled={!selected.size} onClick={preview}>
        {t("Review restore changes")}
      </Button>
    </Group>
  );
}
export function Backups(props: Props) {
  const { t, data, id } = props;
  const [guild, select] = useState(id);
  const { data: guilds = [], error: serverError } = useServers();
  const [list, show] = useState<Entry[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const [saved, load] = useState<{ spec: Structure; template: boolean; key: string }>();
  useEffect(() => {
    let active = true;
    show([]);
    load(undefined);
    fail(false);
    guildApi(guild)
      .backups()
      .then(
        (rows) => {
          if (active) show(rows);
        },
        () => {
          if (active) fail(true);
        },
      );
    return () => {
      active = false;
    };
  }, [guild]);
  async function act(job: () => Promise<void>) {
    wait(true);
    fail(false);
    load(undefined);
    try {
      await job();
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  function download(template: boolean) {
    const { roles, categories, channels } = data;
    const value = { version: 1, guild: template ? null : id, ...copy({ roles, categories, channels }, template) };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
    a.download = "cordpilot-" + (template ? "template" : id) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <fieldset disabled={busy} className="stack">
      <Group
        title={t("Saved structures")}
        description={t(
          "Includes roles, categories, channels and permissions. No posts or member lists. Cross-server copies omit IDs and individual overrides.",
        )}
      >
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={guild !== id}
            onClick={async () => {
              if (
                !list.length ||
                (await ask({
                  title: t("Save a backup now?"),
                  body: t("If this exceeds the retention limit, the oldest copy is removed."),
                  action: t("Save"),
                }))
              )
                void act(async () => show(await guildApi(id).backups(true)));
            }}
          >
            {t("Save now")}
          </Button>
          <Button variant="secondary" onClick={() => download(false)}>
            {t("Export JSON")}
          </Button>
          <Button variant="secondary" onClick={() => download(true)}>
            {t("Export as template")}
          </Button>
        </div>
        <label>
          {t("Restore from")}
          <select value={guild} onChange={(e) => select(e.target.value)}>
            {guilds.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <div className="records">
          {!list.length && <p className="empty">{t("No saved snapshots.")}</p>}
          {list.map((r) => (
            <button
              type="button"
              className="backup-row"
              aria-pressed={saved?.key === r.id}
              key={r.id}
              onClick={() =>
                act(async () => load({ spec: await guildApi(guild).backup(r.id), template: guild !== id, key: r.id }))
              }
            >
              <span>{new Date(r.created).toLocaleString(t.lang)}</span>
              <span className="status">{r.slot.length === 36 ? t("Manual") : t("Automatic")}</span>
              <span className="ml-auto text-muted">{t("View")}</span>
              <ChevronRight size={15} className="text-muted" />
            </button>
          ))}
        </div>
      </Group>
      <Group title={t("Import JSON")} description={t("Restore from an exported JSON file or template.")}>
        <label>
          {t("File")}
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f)
                void act(async () => {
                  if (f.size > 2000000) throw Error();
                  const raw = JSON.parse(await f.text());
                  if (
                    raw.version !== 1 ||
                    ![raw.roles, raw.channels, raw.categories].every(Array.isArray) ||
                    raw.categories.some(
                      (r: { channels?: unknown }) => r.channels !== undefined && !Array.isArray(r.channels),
                    ) ||
                    flatten(raw).some(
                      (r) =>
                        typeof r.name !== "string" ||
                        ("overwrites" in r &&
                          (!Array.isArray(r.overwrites) || r.overwrites.some((x) => typeof x.target !== "string"))),
                    )
                  )
                    throw Error();
                  load({ spec: raw, template: raw.guild !== id, key: f.name });
                });
            }}
          />
        </label>
      </Group>
      {(error || serverError) && (
        <p role="alert" className="notice danger">
          {t("Check admin permissions or file format.")}
        </p>
      )}
      {saved && <Restore {...props} key={saved.key} source={saved.spec} template={saved.template} />}
    </fieldset>
  );
}
