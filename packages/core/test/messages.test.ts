import { expect, it } from "vitest";
import { MessageSchema } from "../src/messages/schema";
import { discordBody } from "../src/messages/render";
import { publicationPlan } from "../src/messages/plan";
import { nextRun } from "../src/messages/deliver";
import type { Ctx, Snapshot } from "../src";

const channel = "111111111111111111",
  role = "222222222222222222";
const snap = {
  guild: { id: "g", ownerId: "owner" },
  roles: [
    { id: "g", permissions: "8" },
    { id: role, name: "Member", permissions: "0" },
  ],
  bot: { userId: "bot", permissions: "8" },
  channels: [{ id: channel, type: 0, overwrites: [] }],
} as unknown as Snapshot;
it.each([
  {},
  { embeds: [{}] },
  { embeds: [{ description: "a".repeat(4000) }, { description: "b".repeat(2001) }] },
  { sections: ["A"], content: "B" },
  { sections: ["A"], embeds: [{ title: "B" }] },
  { sender: { username: "help" }, controls: [{ type: "agree", label: "agree", role }] },
  { controls: [{ type: "menu", label: "pick", roles: [role, role] }] },
  { content: "A", repeat: "weekly" },
  { content: "hello", edit: role, at: "2030-01-01T00:00:00Z" },
  { content: "/webhooks/123456789/secret" },
  { embeds: [{ title: "hello", url: "https://user:pass@example.org" }] },
  { files: [{ name: "../bad", data: "YQ==" }] },
])("rejects invalid message %#", (body) => {
  expect(MessageSchema.safeParse({ channel, ...body }).success).toBe(false);
});
it("renders embeds, keeps control indices and suppresses notifications by default", () => {
  const v = MessageSchema.parse({
    channel,
    embeds: [{ title: "A", color: "#123abc" }],
    controls: [
      { type: "link", label: "Help", url: "https://example.org" },
      { type: "menu", label: "Select", roles: [role] },
      { type: "role", label: "Join", role },
    ],
  });
  expect(discordBody(v, snap, "version")).toMatchObject({
    allowed_mentions: { parse: [] },
    embeds: [{ color: 0x123abc }],
    components: [
      { components: [{ style: 5 }] },
      { components: [{ custom_id: "post:version:1", options: [{ label: "Member", value: role }] }] },
      { components: [{ custom_id: "post:version:2" }] },
    ],
  });
});
it("renders V2 text inside a container with a separator", () => {
  const body = discordBody({ channel, sections: ["a", "b"] }, snap, "version");
  expect(body).toMatchObject({
    flags: 32768,
    components: [{ type: 17, components: [{ type: 10 }, { type: 14 }, { type: 10 }] }],
  });
  expect(body).not.toHaveProperty("embeds");
});
it("binds attachments to the approval without including the file data", async () => {
  const plan = async (data: string) =>
    publicationPlan({} as Ctx, { source: "dashboard", userId: "u" }, snap, {
      channel,
      files: [{ name: "test.txt", data }],
    });
  const a = await plan("aGVsbG8=");
  expect(a.plan.issues).toEqual([]);
  expect(JSON.stringify(a.plan)).not.toContain("aGVsbG8=");
  expect(a.plan.steps).not.toEqual((await plan("dGVzdA==")).plan.steps);
});
it("skips missed intervals and stops after a one-time delivery", () => {
  const day = 86400000;
  expect(nextRun(new Date(0), "weekly", 14 * day)).toEqual(new Date(21 * day));
  expect(nextRun(new Date(1), "daily", 2 * day)).toEqual(new Date(2 * day + 1));
  expect(nextRun(new Date(0), undefined, 0)).toBeNull();
});
