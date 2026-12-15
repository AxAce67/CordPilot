import { expect, it, vi } from "vitest";
import { EventEmitter } from "node:events";
import { AuditLogEvent, Events, type Client } from "discord.js";
import { type Ctx, type Policy } from "@cordpilot/core";
import { initial } from "../../../packages/core/src/security/schema";
import { messageRules, joinRules, Windows } from "../src/security/detect";
import { protect } from "../src/security/runtime";

const room = "100000000000000001";
const event = { at: 10, id: "1", guild: "guild", channel: room, user: "user", text: "hi", mentions: 0 };
const v: Policy = {
  ...initial,
  honeypot: "monitor",
  trap: room,
  invite: "delete",
  phishing: "timeout",
  domains: ["bad.example"],
  mentions: "monitor",
};
it("records matches without treating a suffix lookalike as a blocked domain", () => {
  const check = (text: string) => messageRules(v, new Windows(), { ...event, text, mentions: 8 }).rules;
  expect(check("notbad.example bad.example.net")).toEqual(["honeypot", "mentions"]);
  expect(check("https://sub.bad.example/page discord.gg/test")).toEqual(["honeypot", "mentions", "invite", "phishing"]);
  expect(check("https://discord.com/invite/abc")).toContain("invite");
});
it("ignores excluded channels and users", () => {
  for (const extra of [{ channels: [room] }, { users: [event.user] }])
    expect(messageRules({ ...v, ...extra }, new Windows(), event).rules).toEqual([]);
});
it("separates guilds, counts repeated text, and expires samples", () => {
  const w = new Windows();
  const check = (id: string, guild: string, at: number) =>
    messageRules({ ...initial, spam: "delete", duplicates: 2 }, w, { ...event, id, guild, at }).rules;
  expect(check("1", "a", 0)).toEqual([]);
  expect(check("1", "a", 1)).toEqual([]);
  expect(check("2", "b", 5)).toEqual([]);
  expect(check("3", "a", 10)).toEqual(["spam"]);
  expect(check("4", "a", 5010)).toEqual([]);
});
it("separates bot joins, new accounts and member bursts", () => {
  const w = new Windows();
  const config: Policy = { ...initial, young: "timeout", raid: "monitor", joins: 2, bots: "kick" };
  expect(joinRules(config, w, "g", "a", true, 0, 10)).toEqual(["bots"]);
  expect(joinRules(config, w, "g", "b", false, 0, 10)).toEqual(["young"]);
  expect(joinRules(config, w, "g", "c", false, 0, 20)).toEqual(["raid", "young"]);
  expect(joinRules(config, w, "g", "d", false, 0, 90000000)).toEqual([]);
});
function fixture(config: Policy) {
  const client = Object.assign(new EventEmitter(), { user: { id: "bot" } });
  const update = vi.fn(),
    rows = new Set<string>();
  const db = {
    query: { moduleConfigs: { findFirst: async () => ({ config }) } },
    insert: () => ({
      values: (row: { id: string }) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            if (rows.has(row.id)) return [];
            rows.add(row.id);
            return [row];
          },
        }),
      }),
    }),
    update: () => ({ set: update.mockImplementation(() => ({ where: async () => {} })) }),
  };
  const member = {
    id: "user",
    guild: { ownerId: "owner" },
    client,
    roles: { cache: new Map() },
    permissions: { any: () => false },
    user: { bot: false },
    timeout: vi.fn(),
  };
  const guild = { id: "guild", members: { fetch: async () => member } };
  const m = {
    ...event,
    member,
    author: { id: member.id },
    inGuild: () => true,
    guild,
    channelId: room,
    guildId: "guild",
    createdTimestamp: 1,
    content: "test",
    mentions: { roles: new Map(), users: new Map() },
    delete: vi.fn(),
  };
  protect(client as unknown as Client, { db } as unknown as Ctx);
  return { client, member, guild, m, update };
}
it("monitor does not delete or timeout, even on duplicate gateway events", async () => {
  const { client, m, member, update } = fixture(v);
  client.emit(Events.MessageCreate, m);
  client.emit(Events.MessageCreate, m);
  await vi.waitFor(() => expect(update).toHaveBeenCalledWith({ outcome: "monitor" }));
  expect(update).toHaveBeenCalledTimes(1);
  expect(m.delete).not.toHaveBeenCalled();
  expect(member.timeout).not.toHaveBeenCalled();
});
it("deletes and isolates after a trap hit, protecting staff", async () => {
  const { client, m, member, update } = fixture({ ...v, honeypot: "timeout" });
  client.emit(Events.MessageCreate, m);
  await vi.waitFor(() => expect(update).toHaveBeenCalledWith({ outcome: "delete, timeout" }));
  member.permissions.any = () => true;
  client.emit(Events.MessageCreate, { ...m, id: "2" });
  await vi.waitFor(() => expect(update).toHaveBeenCalledWith({ outcome: "protected" }));
  expect(m.delete).toHaveBeenCalledTimes(1);
  expect(member.timeout).toHaveBeenCalledTimes(1);
});
it("correlates destructive audit events by actor without sanctioning them", async () => {
  const { client, guild, update, member } = fixture({ ...initial, nuke: "monitor", changes: 2 });
  for (const [id, executorId] of [
    ["1", "a"],
    ["2", "b"],
    ["3", "a"],
  ])
    client.emit(
      Events.GuildAuditLogEntryCreate,
      { id, executorId, action: AuditLogEvent.ChannelDelete, createdTimestamp: 1 },
      guild,
    );
  await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
  expect(member.timeout).not.toHaveBeenCalled();
});
