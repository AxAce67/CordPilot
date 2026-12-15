import { it, expect, vi } from "vitest";
import { weekSlot } from "../src/automation/workflows";
import { cooling, payload } from "../src/automation/run";
import { roomInteraction } from "../src/automation/voice";
import { initial } from "../../../packages/core/src/automation/schema";
import type { Ctx } from "@cordpilot/core";
import type { Interaction } from "discord.js";

it("does not miss a Sunday slot when the scheduler crosses midnight JST", () => {
  expect(weekSlot(new Date("2026-12-13T15:01:00Z"), 0, "23:59")).toBe("2026-12-13");
  expect(weekSlot(new Date("2026-12-13T15:04:00Z"), 0, "23:59")).toBeNull();
  expect(weekSlot(new Date("2026-12-13T14:58:00Z"), 0, "23:59")).toBeNull();
});
it("renders arguments once without pinging members", () => {
  const message = payload(initial(), { body: "{arg} · {user}" }, { arg: "@everyone {user}", user: "staff" });
  expect(message.embeds[0]?.description).toBe("@everyone {user} · staff");
  expect(message.allowedMentions.parse).toEqual([]);
});
it("throttles a single cooldown key", () => {
  expect(cooling("test-one", 10)).toBe(false);
  expect(cooling("test-one", 10)).toBe(true);
  expect(cooling("test-two", 10)).toBe(false);
});
it("refuses a room control request from another member", async () => {
  const ctx = { db: { query: { voiceRooms: { findFirst: async () => ({ owner: "other" }) } } } } as unknown as Ctx;
  const reply = vi.fn();
  const i = {
    isButton: () => true,
    inCachedGuild: () => true,
    customId: "room:1",
    channel: { id: "room", type: 2 },
    user: { id: "me" },
    reply,
  } as unknown as Interaction;
  expect(await roomInteraction(ctx, i)).toBe(true);
  expect(reply).toHaveBeenCalledWith(expect.objectContaining({ content: expect.stringContaining("オーナー専用") }));
});
