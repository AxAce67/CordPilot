import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, buildActionPlan, ServerActionsSchema, type ServerResources, type Snapshot } from "../src";

const id = (n: number) => `1000000000000${String(n).padStart(5, "0")}`;
const G = id(0);
const future = new Date(Date.now() + 86_400_000).toISOString();

const snap: Snapshot = {
  guild: { id: G, name: "Test", ownerId: "1", features: [], raw: {} },
  bot: { userId: "2", permissions: ALL_PERMISSIONS.toString(), topRole: { id: id(350), position: 5 } },
  roles: [],
  channels: [
    { id: id(400), name: "general", type: 0, parentId: null, position: 0, raw: {}, overwrites: [] },
    { id: id(401), name: "Lounge", type: 2, parentId: null, position: 1, raw: {}, overwrites: [] },
  ],
  emojis: [],
  stickers: [],
  automod: [],
  welcomeScreen: null,
  onboarding: null,
};
const resources: ServerResources = { invites: [{ code: "abc", channel: "general" }], webhooks: [], events: [] };
const plan = (actions: unknown) => buildActionPlan(snap, resources, ServerActionsSchema.parse(actions));
const messages = (p: ReturnType<typeof plan>) => p.issues.map((i) => i.message).join("\n");

describe("buildActionPlan", () => {
  it("creates invites with seconds-based limits and accepts invite URLs for deletion", () => {
    const p = plan([
      { action: "create_invite", channel: "general", maxAgeHours: 2, maxUses: 5 },
      { action: "delete_invite", code: "https://discord.gg/abc" },
    ]);
    expect(p.issues).toEqual([]);
    expect(p.steps).toEqual([
      { op: "create_invite", channelId: id(400), channel: "general", body: { max_age: 7200, max_uses: 5, temporary: false, unique: true } },
      { op: "delete_invite", code: "abc" },
    ]);
  });

  it("validates image URLs and boost-gated images", () => {
    expect(messages(plan([{ action: "set_image", target: "icon", url: "http://example.com/a.png" }]))).toContain("https");
    expect(messages(plan([{ action: "set_image", target: "banner", url: "https://example.com/a.png" }]))).toContain("ブースト");
    expect(plan([{ action: "set_image", target: "icon", url: null }]).issues).toEqual([]);
  });

  it("builds voice and external events and rejects bad times", () => {
    const voice = plan([{ action: "create_event", name: "Game night", start: future, channel: "Lounge" }]);
    expect(voice.steps[0]).toMatchObject({ op: "create_event", body: { channel_id: id(401), entity_type: 2 } });
    expect(messages(plan([{ action: "create_event", name: "x", start: future, location: "Tokyo" }]))).toContain("location と end");
    expect(messages(plan([{ action: "create_event", name: "x", start: "2020-01-01T00:00:00Z", channel: "Lounge" }]))).toContain("過去");
  });

  it("reports unknown targets", () => {
    expect(messages(plan([{ action: "delete_webhook", id: id(900) }]))).toContain("見つかりません");
    expect(messages(plan([{ action: "create_webhook", channel: "nope", name: "x" }]))).toContain("見つかりません");
  });
});
