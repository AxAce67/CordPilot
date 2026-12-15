import { afterEach, expect, it, vi } from "vitest";
import { cached, guildReads } from "../src/pages/dashboard/reads";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("shares an in-flight read, then expires it from completion time", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn(async (key: string) => key);
  const read = cached(fetcher, 100);
  const first = read.get("open");
  vi.advanceTimersByTime(200);
  expect(read.get("open")).toBe(first);
  await first;
  expect(read.peek("open")).toBe("open");
  expect(read.peek("closed")).toBeUndefined();
  vi.advanceTimersByTime(100);
  expect(read.peek("open")).toBeUndefined();
  await read.get("open");
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("allows retry after a failed read", async () => {
  const read = cached(vi.fn(async () => "ok").mockRejectedValueOnce(new Error("offline")));
  await expect(read.get(undefined)).rejects.toThrow("offline");
  expect(await read.get(undefined)).toBe("ok");
});

it("ignores late responses after refresh", async () => {
  let finish!: (value: string) => void;
  const read = cached(
    vi
      .fn(async () => "new")
      .mockImplementationOnce(
        () =>
          new Promise<string>((resolve) => {
            finish = resolve;
          }),
      ),
  );
  const old = read.get(undefined);
  read.clear();
  await read.get(undefined);
  finish("old");
  await old;
  expect(read.peek(undefined)).toBe("new");
});

it("isolates guilds and drops both management and history on invalidation", async () => {
  const fetcher = vi.fn(async (path: string) => Response.json({ path }));
  vi.stubGlobal("fetch", fetcher);
  const a = guildReads("1");
  const b = guildReads("2");
  await Promise.all([a.management.get(), a.management.get(), a.overview.get(1), b.management.get()]);
  expect(fetcher).toHaveBeenCalledTimes(3);
  a.clear();
  expect(a.management.peek()).toBeUndefined();
  expect(a.overview.peek(1)).toBeUndefined();
  expect(b.management.peek()).toEqual({ path: "/api/v1/guilds/2/manage" });
});

it("uses the summary for page one without mixing in later history pages", async () => {
  const fetcher = vi.fn(async (path: string) => Response.json({ path }));
  vi.stubGlobal("fetch", fetcher);
  const { overview } = guildReads("1");
  const summary = await overview.get(0);
  expect(overview.peek(1)).toBe(summary);
  expect(await overview.get(1)).toBe(summary);
  expect(await overview.get(2)).not.toBe(summary);
  expect(fetcher).toHaveBeenCalledTimes(2);
  overview.clear();
  expect(overview.peek(1)).toBeUndefined();
});
