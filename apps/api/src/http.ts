import { AccessDenied, redactSecrets, safeFailure } from "@cordpilot/core";
import type { Context, Hono, Env } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { ZodError } from "zod";

export function invalid(c: Context, error?: ZodError) {
  const message = error?.issues
    .slice(0, 12)
    .map((i) => i.path.join("."))
    .join(", ");
  return c.json({ error: "invalid", message }, 400);
}

export function requestLimit(max = 120) {
  const buckets = new Map<string, number>();
  let end = 0;
  return (id: string, now = Date.now()) => {
    if (now >= end) {
      buckets.clear();
      end = now + 60000;
    }
    const used = buckets.get(id) ?? 0;
    if (used >= max || (!used && buckets.size >= 10000)) {
      return Response.json(
        { error: "rate_limited" },
        { status: 429, headers: { "Retry-After": String(Math.ceil((end - now) / 1000)) } },
      );
    }
    buckets.set(id, used + 1);
  };
}

export function protect<E extends Env>(app: Hono<E>, origin: string) {
  app.onError((e, c) => {
    if (e instanceof AccessDenied) return c.json({ error: "forbidden", message: redactSecrets(e.message) }, 403);
    console.error("request failed", safeFailure(e));
    return c.json({ error: "internal" }, 500);
  });
  app.use("*", async (c, next) => {
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
    c.header("Content-Security-Policy", "frame-ancestors 'none'");
    if (c.req.path.startsWith("/api/") || c.req.path === "/mcp") c.header("Cache-Control", "no-store");
    await next();
  });
  const limit = (maxSize: number) => bodyLimit({ maxSize, onError: (c) => c.json({ error: "too_large" }, 413) });
  app.use("/api/auth/*", limit(1024 * 1024));
  app.use("/api/v1/*", limit(16 * 1024 * 1024));
  app.use(
    "/mcp",
    async (c, next) => {
      const source = c.req.header("origin");
      if (source !== undefined && source !== origin) return c.json({ error: "forbidden" }, 403);
      await next();
    },
    limit(16 * 1024 * 1024),
  );
}
