import { afterEach, expect, it, vi } from "vitest";
import { revalidating } from "../src/util";

afterEach(() => vi.useRealTimers());

it("serves a stale value at once and refreshes it in the background", async () => {
  vi.useFakeTimers();
  const cache = revalidating<number>(1000, 10_000);
  let n = 0;
  const load = vi.fn(async () => ++n);
  expect(await cache("k", load)).toBe(1);
  vi.advanceTimersByTime(2000);
  expect(await cache("k", load)).toBe(1);
  await Promise.resolve();
  expect(await cache("k", load)).toBe(2);
  expect(load).toHaveBeenCalledTimes(2);
});

it("waits for a new value when asked for fresh data or when the copy is too old", async () => {
  vi.useFakeTimers();
  const cache = revalidating<number>(1000, 10_000);
  let n = 0;
  const load = async () => ++n;
  await cache("k", load);
  vi.advanceTimersByTime(10);
  expect(await cache("k", load, 0)).toBe(2);
  vi.advanceTimersByTime(20_000);
  expect(await cache("k", load)).toBe(3);
});

it("drops the stale copy when a background refresh fails", async () => {
  vi.useFakeTimers();
  const cache = revalidating<number>(1000, 10_000);
  await cache("k", async () => 1);
  vi.advanceTimersByTime(2000);
  expect(await cache("k", () => Promise.reject(new Error("revoked")))).toBe(1);
  await Promise.resolve();
  await expect(cache("k", () => Promise.reject(new Error("revoked")))).rejects.toThrow("revoked");
});
