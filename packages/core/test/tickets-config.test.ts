import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, buildTicketsPlan, toTicketsInput, type Snapshot, type TicketsConfig } from "../src";

const id = (n: number) => `1000000000000${String(n).padStart(5, "0")}`;
const G = id(0);
const ch = (n: number, name: string, type: number) => ({
  id: id(n),
  name,
  type,
  parentId: null,
  position: n,
  raw: {},
  overwrites: [],
});
const snap = {
  guild: { id: G, name: "T", ownerId: "1", features: [], raw: { preferred_locale: "ja" } },
  bot: { userId: "2", permissions: ALL_PERMISSIONS.toString(), topRole: { id: id(350), position: 5 } },
  roles: [
    { id: G, name: "@everyone", permissions: "0", position: 0 },
    { id: id(300), name: "Staff", permissions: "0", position: 1 },
  ],
  channels: [ch(400, "サポート", 4), ch(401, "お問い合わせ", 0), ch(402, "ticket-log", 0)],
} as unknown as Snapshot;

const input = {
  logChannel: "ticket-log",
  types: [
    { key: "support", label: "質問", category: "サポート", staffRoles: ["Staff"] },
    {
      key: "bug",
      label: "不具合報告",
      category: "サポート",
      staffRoles: ["Staff"],
      form: [{ label: "OS", style: "short" }],
    },
  ],
  panels: [{ key: "main", channel: "お問い合わせ", title: "お問い合わせ", types: ["support", "bug"] }],
};

const applied = (plan: ReturnType<typeof buildTicketsPlan>): TicketsConfig => {
  const config = structuredClone(plan.steps.find((s) => s.op === "set_module_config")!.config) as TicketsConfig;
  config.panels[0]!.messageId = id(900);
  return config;
};

describe("ticket system config", () => {
  it("resolves names, posts the panel and stores the config", () => {
    const p = buildTicketsPlan(snap, input, null);
    expect(p.issues).toEqual([]);
    expect(p.steps.map((s) => s.op)).toEqual(["post_panel", "set_module_config"]);
    const config = applied(p);
    expect(config).toMatchObject({
      language: "ja",
      logChannelId: id(402),
      types: [{ categoryId: id(400), staffRoleIds: [id(300)] }, {}],
    });
    type Node = { type: number; components?: Node[]; custom_id?: string; content?: string };
    const body = (p.steps[0] as unknown as { body: { flags: number; components: Node[] } }).body;
    expect(body.flags).toBeUndefined();
    expect(body).toMatchObject({ embeds: [{ title: "お問い合わせ" }] });
    const container = body.components[0]!;
    const buttons = container.components!;
    expect(buttons.map((c) => c.custom_id)).toEqual(["tk:open:main:support", "tk:open:main:bug"]);
    expect(JSON.stringify(container)).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("plans nothing when re-applied, and updates only the panel that changed", () => {
    const current = applied(buildTicketsPlan(snap, input, null));
    expect(buildTicketsPlan(snap, input, current).steps).toEqual([]);
    expect(buildTicketsPlan(snap, toTicketsInput(current), current).steps).toEqual([]);
    const retitled = buildTicketsPlan(
      snap,
      { ...input, panels: [{ ...input.panels[0]!, title: "サポート窓口" }] },
      current,
    );
    expect(retitled.steps.map((s) => s.op)).toEqual(["update_panel", "set_module_config"]);
    const moved = buildTicketsPlan(
      snap,
      { ...input, panels: [{ ...input.panels[0]!, channel: "ticket-log" }] },
      current,
    );
    expect(moved.steps.map((s) => s.op)).toEqual(["post_panel", "delete_panel_message", "set_module_config"]);
    const legacy = { ...current, panels: current.panels.map((p) => ({ ...p, rendered: undefined })) };
    expect(buildTicketsPlan(snap, input, legacy).steps.map((s) => s.op)).toEqual([
      "post_panel",
      "delete_panel_message",
      "set_module_config",
    ]);
  });

  it("validates references and Discord limits", () => {
    const bad = buildTicketsPlan(
      snap,
      {
        types: [
          { key: "a", label: "A", category: "なし", staffRoles: ["Nobody"] },
          { key: "a", label: "B", mode: "thread", staffRoles: ["Staff"] },
        ],
        panels: [{ key: "p", channel: "お問い合わせ", title: "x", types: ["a", "zzz", "a", "a", "a", "a"] }],
      },
      null,
    );
    const m = bad.issues.map((i) => i.message).join("\n");
    expect(m).toContain("カテゴリ「なし」が見つかりません");
    expect(m).toContain("ロール「Nobody」");
    expect(m).toContain("重複");
    expect(m).toContain("parentChannel が必要");
    expect(m).toContain("種類「zzz」");
    expect(m).toContain("ボタンは5個まで");
  });

  it("removes the panel and the config when set to null", () => {
    const current = applied(buildTicketsPlan(snap, input, null));
    expect(buildTicketsPlan(snap, null, current).steps.map((s) => s.op)).toEqual([
      "delete_panel_message",
      "set_module_config",
    ]);
  });
});

it("keeps the existing panel when only staff controls change", () => {
  const current = applied(buildTicketsPlan(snap, input, null));
  const templates = { staff: { title: "窓口", buttons: { claim: { label: "対応開始", style: "success" } } } };
  const plan = buildTicketsPlan(snap, { ...input, templates }, current);
  expect(plan.steps.map((s) => s.op)).toEqual(["set_module_config"]);
  expect(toTicketsInput(applied(plan)).templates).toEqual(templates);
});

it("rejects unknown controls and attempts to change action IDs", () => {
  for (const buttons of [{ attack: { label: "x" } }, { claim: { custom_id: "tk:delete:x" } }])
    expect(() => buildTicketsPlan(snap, { ...input, templates: { staff: { buttons } } }, null)).toThrow();
});
