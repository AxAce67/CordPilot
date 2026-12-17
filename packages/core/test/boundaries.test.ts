import { it, expect, vi } from "vitest";
import { PermissionFlagsBits as P, ChannelType } from "discord-api-types/v10";
import {
  AccessDenied,
  applyPlan,
  buildActionPlan,
  listGuilds,
  redactSecrets,
  ServerActionsSchema,
  type Snapshot,
  type Ctx,
} from "../src";
import { fetchResources, visibleThreads, findChannelId } from "../src/operations/resources";
const actor = {
  userId: "42",
  permissions: String(P.ManageGuild | P.SendMessages | P.ViewChannel),
  roleIds: [],
  topRole: null,
};
const snap = {
  guild: { id: "1", ownerId: "100" },
  bot: { ...actor, userId: "2", permissions: "8" },
  actor,
  roles: [{ id: "1", permissions: actor.permissions }],
  channels: [
    {
      id: "3",
      type: 0,
      name: "general",
      overwrites: [{ id: "42", type: 1, deny: String(P.SendMessages), allow: "0" }],
    },
  ],
} as unknown as Snapshot;
it("checks the member overwrite even when the bot is administrator", async () => {
  const get = vi.fn(async () => ({ threads: [] }));
  const actions = ServerActionsSchema.parse([{ action: "send_message", channel: "general", content: "test" }]);
  const resources = await fetchResources({ rest: { get } } as unknown as Ctx, snap, actions);
  expect(buildActionPlan(snap, resources, actions).issues.some((i) => i.level === "error")).toBe(true);
});
it("does not prefetch history or reveal private threads without permission", async () => {
  const get = vi.fn(async () => ({ threads: [{ id: "5", type: ChannelType.PrivateThread, parent_id: "3" }] }));
  const rest = { get } as unknown as Ctx["rest"];
  expect(await visibleThreads(rest, snap)).toEqual([]);
  expect(findChannelId(snap, [{ id: "6", parentId: "3" }], "6")).toBeUndefined();
  const actions = ServerActionsSchema.parse([
    { action: "pin_message", channel: "general", messageId: "111111111111111111" },
  ]);
  await fetchResources({ rest } as Ctx, snap, actions);
  expect(get.mock.calls).toHaveLength(2);
  expect(findChannelId({ ...snap, actor: undefined }, [], "3")).toBe("3");
});
it("does not fall back to local guild enumeration", async () => {
  await expect(listGuilds({} as Ctx, { source: "mcp", userId: "42" })).rejects.toThrow(AccessDenied);
});
it("masks credentials in text and query strings", () => {
  const secret = "a".repeat(32);
  for (const value of ["Bearer ", "Bot ", "?access_token=", "/api/v10/webhooks/" + 123 + "/"])
    expect(redactSecrets(value + secret)).not.toContain(secret);
});
it("keeps one result for a completed step if progress persistence fails", async () => {
  const post = vi.fn(async () => ({ id: "42" }));
  const step = { op: "send_message", channelId: "3", channel: "general", body: { content: "ok" } } as const;
  const result = await applyPlan(
    { post } as unknown as Ctx["rest"],
    { guildId: "1", issues: [], steps: [step, step] },
    {
      onProgress: async () => {
        throw new Error("private");
      },
    },
  );
  expect(result.ok).toBe(false);
  expect(result.results).toHaveLength(1);
  expect(result.results[0]?.ok).toBe(true);
  expect(post).toHaveBeenCalledTimes(1);
  expect(result.error).not.toContain("private");
});
