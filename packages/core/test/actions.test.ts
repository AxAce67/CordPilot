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
  sounds: [],
  widget: { enabled: false, channelId: null },
};
const resources: ServerResources = {
  invites: [{ code: "abc", channel: "general" }],
  webhooks: [],
  events: [],
  templates: [],
  threads: [],
  messages: new Map(),
  giveaways: [],
};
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
      {
        op: "create_invite",
        channelId: id(400),
        channel: "general",
        body: { max_age: 7200, max_uses: 5, temporary: false, unique: true },
      },
      { op: "delete_invite", code: "abc" },
    ]);
  });

  it("validates image URLs and boost-gated images", () => {
    expect(messages(plan([{ action: "set_image", target: "icon", url: "http://example.com/a.png" }]))).toContain(
      "https",
    );
    expect(messages(plan([{ action: "set_image", target: "banner", url: "https://example.com/a.png" }]))).toContain(
      "ブースト",
    );
    expect(plan([{ action: "set_image", target: "icon", url: null }]).issues).toEqual([]);
  });

  it("builds voice and external events and rejects bad times", () => {
    const voice = plan([{ action: "create_event", name: "Game night", start: future, channel: "Lounge" }]);
    expect(voice.steps[0]).toMatchObject({ op: "create_event", body: { channel_id: id(401), entity_type: 2 } });
    expect(messages(plan([{ action: "create_event", name: "x", start: future, location: "Tokyo" }]))).toContain(
      "location と end",
    );
    expect(
      messages(plan([{ action: "create_event", name: "x", start: "2020-01-01T00:00:00Z", channel: "Lounge" }])),
    ).toContain("過去");
  });

  it("repeats events on the weekday Discord counts in UTC", () => {
    const start = "2099-01-10T05:00:00+09:00"; // Friday, January 9 in UTC
    const rule = (repeat: string) =>
      plan([{ action: "create_event", name: "Game night", start, channel: "Lounge", repeat }]).steps[0];
    expect(rule("biweekly")).toMatchObject({
      body: { recurrence_rule: { frequency: 2, interval: 2, by_weekday: [4], start: "2099-01-09T20:00:00.000Z" } },
    });
    expect(rule("monthly")).toMatchObject({
      body: { recurrence_rule: { frequency: 1, interval: 1, by_n_weekday: [{ n: 2, day: 4 }] } },
    });
  });

  it("checks giveaways and polls before they are posted", () => {
    const giveaway = { action: "create_giveaway", channel: "general", prize: "Nitro" };
    expect(plan([{ ...giveaway, ends: future }]).steps[0]).toMatchObject({ winners: 1, memberDays: 0 });
    expect(messages(plan([{ ...giveaway, ends: "2020-01-01T00:00:00Z" }]))).toContain("過去");
    expect(messages(plan([{ ...giveaway, ends: future, role: "nope" }]))).toContain("nope");
    expect(messages(plan([{ ...giveaway, channel: "Lounge", ends: future }]))).toContain("Lounge");
    const poll = { action: "create_poll", channel: "general", question: "?", answers: [{ text: "a" }, { text: "b" }] };
    expect(plan([poll]).steps[0]).toMatchObject({ body: { duration: 24, allow_multiselect: false } });

    const giveawayId = "3afdf1e9-0d3c-4ca0-af80-7fd6363c21c9";
    const ended = {
      id: giveawayId,
      channel: id(400),
      prize: "Nitro",
      status: "ended",
      picked: [{ id: id(7), name: "a" }],
    };
    const after = (action: unknown) =>
      buildActionPlan(snap, { ...resources, giveaways: [ended] }, ServerActionsSchema.parse([action]));
    expect(messages(after({ action: "end_giveaway", id: giveawayId }))).toContain("終了");
    expect(after({ action: "reroll_giveaway", id: giveawayId, user: id(7) }).issues).toEqual([]);
    expect(messages(after({ action: "reroll_giveaway", id: giveawayId, user: id(8) }))).toContain("当選者");
  });

  describe("threads and messages", () => {
    const old = new Date(Date.now() - 20 * 86_400_000).toISOString();
    const recent = new Date().toISOString();
    const msg = (n: number, authorId: string, timestamp: string, pinned = false) =>
      [
        id(n),
        {
          id: id(n),
          channelId: id(400),
          authorId,
          author: authorId === "2" ? "CordPilot" : "alice",
          timestamp,
          content: "hi",
          pinned,
        },
      ] as const;
    const withMessages: ServerResources = {
      ...resources,
      threads: [{ id: id(450), name: "help-thread", parentId: id(400) }],
      messages: new Map([msg(800, "2", recent), msg(801, "2", recent), msg(802, "9", old, true)]),
    };
    const act = (actions: unknown) => buildActionPlan(snap, withMessages, ServerActionsSchema.parse(actions));

    it("bulk-deletes recent messages and falls back to single deletes for old ones", () => {
      expect(
        act([{ action: "delete_messages", channel: "general", messageIds: [id(800), id(801)] }]).steps[0],
      ).toMatchObject({ bulk: true });
      expect(
        act([{ action: "delete_messages", channel: "general", messageIds: [id(800), id(802)] }]).steps[0],
      ).toMatchObject({ bulk: false });
    });

    it("only edits the bot's own messages and skips no-op pins", () => {
      expect(
        act([{ action: "edit_message", channel: "general", messageId: id(802), content: "x" }])
          .issues.map((i) => i.message)
          .join(),
      ).toContain("Bot以外");
      expect(act([{ action: "pin_message", channel: "general", messageId: id(802) }]).steps).toEqual([]);
      expect(act([{ action: "unpin_message", channel: "general", messageId: id(802) }]).steps[0]).toMatchObject({
        op: "unpin_message",
      });
    });

    it("resolves threads by name and never pings on bot messages", () => {
      expect(act([{ action: "update_thread", thread: "help-thread", archived: true }]).steps[0]).toEqual({
        op: "update_thread",
        threadId: id(450),
        name: "help-thread",
        body: { archived: true },
      });
      expect(act([{ action: "send_message", channel: id(450), content: "@everyone hi" }]).steps[0]).toMatchObject({
        body: { content: "@everyone hi", allowed_mentions: { parse: [] } },
      });
    });
  });

  it("reports unknown targets", () => {
    expect(messages(plan([{ action: "delete_webhook", id: id(900) }]))).toContain("見つかりません");
    expect(messages(plan([{ action: "create_webhook", channel: "nope", name: "x" }]))).toContain("見つかりません");
  });
});
