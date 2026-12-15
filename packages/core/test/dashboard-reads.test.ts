import { expect, it, vi } from "vitest";
import { Routes } from "discord-api-types/v10";
import { AccessDenied, loadAccess, readAccess, type Ctx } from "../src/access";
import { management } from "../src/modules/community";

const actor = { userId: "42", source: "dashboard" } as const;

function fixture() {
  const get = vi.fn(async (path: string) => {
    if (path === Routes.user("@me")) return { id: "20" };
    if (path === Routes.guild("1")) return { id: "1", owner_id: "42", features: ["COMMUNITY"] };
    if (path === Routes.guildRoles("1")) return [{ id: "1", permissions: "0" }];
    if (path === Routes.guildChannels("1")) return [{ id: "11", name: "general", type: 0 }];
    if (path === Routes.guildAutoModerationRules("1")) return [];
    if (path.startsWith("/guilds/1/members/")) return { roles: [] };
    throw new Error("unexpected read");
  });
  const ctx = {
    rest: { get },
    db: { query: { moduleConfigs: { findFirst: async () => undefined } } },
  } as unknown as Ctx;
  return { ctx, get };
}

it("reuses recent dashboard reads until a fresh read is requested", async () => {
  const { ctx, get } = fixture();
  const [data] = await Promise.all([management(ctx, actor, "1"), readAccess(ctx, actor, "1")]);
  expect(data.channels[0]?.name).toBe("general");
  expect(data.canReadAutoMod).toBe(true);
  expect(get).toHaveBeenCalledTimes(7);
  await readAccess(ctx, actor, "1");
  expect(get).toHaveBeenCalledTimes(7);
  await new Promise((r) => setTimeout(r, 1100));
  await readAccess(ctx, { ...actor, fresh: true }, "1");
  expect(get).toHaveBeenCalledTimes(12);
  expect(get).toHaveBeenCalledWith(Routes.user("@me"));
  expect(get.mock.calls.filter(([path]) => path === Routes.user("@me"))).toHaveLength(1);
});

it("keeps permission decisions separate by user, guild, REST client and write path", async () => {
  const { ctx } = fixture();
  const first = readAccess(ctx, actor, "1");
  expect(first).toBe(readAccess(ctx, actor, "1"));
  const fresh = loadAccess(ctx, actor, "1");
  expect(fresh).not.toBe(first);
  const other = readAccess(fixture().ctx, actor, "1");
  expect(other).not.toBe(first);
  await Promise.all([
    first,
    fresh,
    other,
    expect(readAccess(ctx, { ...actor, userId: "33" }, "1")).rejects.toThrow(AccessDenied),
    expect(readAccess(ctx, actor, "2")).rejects.toThrow("unexpected read"),
  ]);
  await expect(readAccess(ctx, { ...actor, userId: "33" }, "1")).rejects.toThrow(AccessDenied);
});
