import { expect, it, vi } from "vitest";
import type { Ctx } from "@cordpilot/core";
import type { GuildMember, Interaction } from "discord.js";
import { communityEvent, roleInteraction } from "../src/community";

const note = { channelId: "room", title: "{user}", description: "{server}", color: "#555555" };
const config = {
  welcome: note,
  leave: note,
  panels: [{ channelId: "room", messageId: "active", roleIds: ["member"] }],
};
const ctx = { db: { query: { moduleConfigs: { findFirst: async () => ({ config }) } } } } as unknown as Ctx;

it.each(["welcome", "leave"] as const)("renders %s embeds without pings", async (event) => {
  const send = vi.fn().mockResolvedValue({});
  const member = {
    user: { username: "@everyone" },
    guild: { id: "guild", name: "Example", channels: { fetch: async () => ({ isSendable: () => true, send }) } },
  } as unknown as GuildMember;
  await communityEvent(ctx, member, event);
  expect(send).toHaveBeenCalledWith({
    embeds: [{ title: "@everyone", description: "Example", color: 0x555555 }],
    allowedMentions: { parse: [] },
  });
});
it("rejects clicks from a replaced role panel before contacting Discord", async () => {
  const editReply = vi.fn(),
    get = vi.fn();
  const interaction = {
    isButton: () => true,
    customId: "cp-role:member",
    guildId: "guild",
    channelId: "room",
    message: { id: "old" },
    user: { id: "u" },
    deferReply: vi.fn(),
    editReply,
  } as unknown as Interaction;
  expect(await roleInteraction({ ...ctx, rest: { get } as unknown as Ctx["rest"] }, interaction)).toBe(true);
  expect(get).not.toHaveBeenCalled();
  expect(editReply).toHaveBeenCalledWith("Role unavailable");
});

const role = "100000000000000002";
function publication(customId: string, type: string, choice?: string, channelId = "room") {
  const controls = type === "menu" ? [{ type, label: "Select", roles: [role] }] : [{ type, label: "Join", role }];
  const query = {
    from: () => query,
    innerJoin: () => query,
    where: async () => [{ channel: "room", deliveryId: "current", input: { channel: "100000000000000001", controls } }],
  };
  const db = { query: { moduleConfigs: { findFirst: async () => null } }, select: () => query };
  const editReply = vi.fn(),
    put = vi.fn(),
    remove = vi.fn();
  const get = vi.fn(async (path: string) => {
    if (path === "/guilds/guild") return { id: "guild", owner_id: "owner", features: [] };
    if (decodeURIComponent(path) === "/users/@me") return { id: "bot" };
    if (path.endsWith("/roles"))
      return [
        { id: "guild", name: "@everyone", permissions: "0", position: 0 },
        { id: "admin", name: "Bot", permissions: "8", position: 10 },
        { id: role, name: "Member", permissions: "0", position: 1 },
      ];
    if (path.includes("/members/")) return { roles: path.endsWith("/bot") ? ["admin"] : [role] };
    return [];
  });
  const interaction = {
    isButton: () => !choice,
    isStringSelectMenu: () => !!choice,
    values: [choice],
    customId,
    channelId,
    guildId: "guild",
    message: { id: "message" },
    user: { id: "u" },
    deferReply: vi.fn(),
    editReply,
  };
  const run = () =>
    roleInteraction(
      { db, rest: { get, put, delete: remove } } as unknown as Ctx,
      interaction as unknown as Interaction,
    );
  return { run, editReply, put, remove, get };
}

it.each([
  ["post:old:0", "role"],
  ["post:0", "role"],
  ["post:current:1", "role"],
  ["post:current:0", "menu", "another"],
  ["post:current:0", "role", undefined, "other"],
])("rejects outdated or mismatched publication controls %#", async (...args) => {
  const [customId, type, choice, channel] = args;
  const click = publication(customId, type, choice, channel);
  expect(await click.run()).toBe(true);
  expect(click.get).not.toHaveBeenCalled();
  expect(click.editReply).toHaveBeenCalledWith("Role unavailable");
});

it.each(["agree", "role", "menu"])("applies %s according to the current publication", async (type) => {
  const click = publication("post:current:0", type, type === "menu" ? role : undefined);
  expect(await click.run()).toBe(true);
  const add = type === "agree";
  expect(add ? click.put : click.remove).toHaveBeenCalledWith("/guilds/guild/members/u/roles/" + role);
  expect(add ? click.remove : click.put).not.toHaveBeenCalled();
});
