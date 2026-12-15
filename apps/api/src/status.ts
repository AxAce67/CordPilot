import { Hono } from "hono";
import type { Pool } from "pg";

const COMPONENTS = ["web", "mcp", "bot", "db"] as const;
const DAYS = 90;
const DAY_MS = 86_400_000;
const JST_OFFSET_MS = 9 * 3_600_000;
const TTL_MS = 60_000;
const BOT_SILENT_SECONDS = 120;
const SEVERITY = ["up", "maintenance", "unknown", "degraded", "down"] as const;

export type StatusState = (typeof SEVERITY)[number];
export interface StatusDay {
  ts: number;
  up: number;
  degraded: number;
  down: number;
  maintenance: number;
}
export interface StatusReport {
  overall: StatusState;
  components: { id: (typeof COMPONENTS)[number]; state: StatusState; uptime: number | null; days: StatusDay[] }[];
  checkedAt: string;
  source: string;
}

interface KenerBar {
  currentStatus?: string;
  uptime?: string;
  uptimeData?: {
    ts: number;
    countOfUp: number;
    countOfDown: number;
    countOfDegraded: number;
    countOfMaintenance: number;
  }[];
}

const toState = (s = ""): StatusState => SEVERITY.find((x) => x === s.toLowerCase()) ?? "unknown";

export function parseReport(bars: Record<string, KenerBar>, source: string): StatusReport {
  const components = COMPONENTS.map((id) => {
    const bar = bars[`cordpilot-${id}`];
    const uptime = Number.parseFloat(bar?.uptime ?? "");
    return {
      id,
      state: toState(bar?.currentStatus),
      uptime: Number.isFinite(uptime) ? uptime : null,
      days: (bar?.uptimeData ?? []).map((d) => ({
        ts: d.ts,
        up: d.countOfUp,
        degraded: d.countOfDegraded,
        down: d.countOfDown,
        maintenance: d.countOfMaintenance,
      })),
    };
  });
  const worst = Math.max(...components.map((c) => SEVERITY.indexOf(c.state)));
  return { overall: SEVERITY[worst]!, components, checkedAt: new Date().toISOString(), source };
}

export const endOfJstDay = (now: number) =>
  (Math.floor((now + JST_OFFSET_MS) / DAY_MS + 1) * DAY_MS - JST_OFFSET_MS) / 1000;

async function fetchReport(source: string) {
  const endOfDay = endOfJstDay(Date.now());
  const tags = COMPONENTS.map((id) => `cordpilot-${id}`).join(",");
  const res = await fetch(
    `${source}/dashboard-apis/monitor-bars?days=${DAYS}&endOfDayTodayAtTz=${endOfDay}&tags=${tags}`,
    { headers: { "user-agent": "CordPilot" }, signal: AbortSignal.timeout(8000) },
  );
  if (!res.ok) throw new Error(`status source answered ${res.status}`);
  return parseReport(((await res.json()) as { data?: Record<string, KenerBar> }).data ?? {}, source);
}

export function statusRoutes(pool: Pick<Pool, "query">, source?: string) {
  const routes = new Hono();
  routes.get("/healthz", (c) => c.text("ok"));
  const check = (path: string, query: string) =>
    routes.get(path, async (c) => {
      const ok = await pool.query(query).then(
        (r) => r.rowCount === 1,
        () => false,
      );
      return c.text(ok ? "ok" : "down", ok ? 200 : 503);
    });
  check("/healthz/db", "select 1");
  check(
    "/healthz/bot",
    `select 1 from heartbeats where service = 'bot' and at > now() - interval '${BOT_SILENT_SECONDS} seconds'`,
  );

  let cached: { at: number; report: Promise<StatusReport> } | undefined;
  routes.get("/api/public/status", async (c) => {
    if (!source) return c.json({ error: "not_found" }, 404);
    if (!cached || Date.now() - cached.at >= TTL_MS) cached = { at: Date.now(), report: fetchReport(source) };
    return cached.report.then(
      (report) => c.json(report),
      () => c.json({ error: "unavailable" }, 502),
    );
  });
  return routes;
}
