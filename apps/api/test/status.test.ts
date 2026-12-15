import { afterEach, expect, it, vi } from "vitest";
import { endOfJstDay, parseReport, statusRoutes } from "../src/status";

const bar = (currentStatus: string, uptime = "99.5") => ({
  currentStatus,
  uptime,
  uptimeData: [{ ts: 86400, countOfUp: 10, countOfDown: 1, countOfDegraded: 0, countOfMaintenance: 0 }],
});
const all = (status: string) =>
  Object.fromEntries(["web", "mcp", "bot", "db"].map((id) => [`cordpilot-${id}`, bar(status)]));

afterEach(() => vi.unstubAllGlobals());

it("reports the worst component and tolerates missing ones", () => {
  expect(parseReport(all("UP"), "s").overall).toBe("up");
  const report = parseReport({ ...all("UP"), "cordpilot-bot": bar("DOWN", "-") }, "s");
  expect(report.overall).toBe("down");
  expect(report.components.find((c) => c.id === "bot")).toMatchObject({ state: "down", uptime: null });
  expect(parseReport({}, "s")).toMatchObject({ overall: "unknown", components: [{ days: [] }, {}, {}, {}] });
});

it("ends the day at midnight in Japan", () => {
  const end = Date.parse("2026-12-16T00:00:00+09:00") / 1000;
  expect(endOfJstDay(Date.parse("2026-12-15T00:00:00+09:00"))).toBe(end);
  expect(endOfJstDay(Date.parse("2026-12-15T23:59:59+09:00"))).toBe(end);
});

it("answers health checks from the database", async () => {
  const health = async (query: () => Promise<{ rowCount: number }>, path: string) =>
    (await statusRoutes({ query } as never).request(path)).status;
  for (const path of ["/healthz/db", "/healthz/bot"]) {
    expect(await health(async () => ({ rowCount: 1 }), path)).toBe(200);
    expect(await health(async () => ({ rowCount: 0 }), path)).toBe(503);
    expect(await health(() => Promise.reject(new Error("offline")), path)).toBe(503);
  }
});

it("caches the source and stays off without one", async () => {
  const fetcher = vi.fn(async () => Response.json({ data: all("UP") }));
  vi.stubGlobal("fetch", fetcher);
  const pool = { query: vi.fn() } as never;
  expect((await statusRoutes(pool).request("/api/public/status")).status).toBe(404);
  const app = statusRoutes(pool, "https://status.invalid");
  await Promise.all([app.request("/api/public/status"), app.request("/api/public/status")]);
  expect((await app.request("/api/public/status")).status).toBe(200);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
