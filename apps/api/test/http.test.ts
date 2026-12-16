import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { it, expect } from "vitest";
import { protect, requestLimit } from "../src/http";
import { serveWeb } from "../src/web";
const app = new Hono();
const origin = "https://fixture.invalid";
protect(app, origin);
app.post("/mcp", (c) => c.text("ok"));
it("accepts same-origin and native clients and rejects foreign origins", async () => {
  for (const source of [origin, undefined, "null", "https://other.invalid"]) {
    const res = await app.request("/mcp", { method: "POST", headers: source ? { origin: source } : {} });
    expect(res.status).toBe(!source || source === origin ? 200 : 403);
    expect(res.headers.get("cache-control")).toBe("no-store");
  }
});
it("bounds input before dispatch", async () => {
  const res = await app.request("/mcp", {
    method: "POST",
    body: "x",
    headers: { "content-length": String(17 * 1024 * 1024) },
  });
  expect(res.status).toBe(413);
});
it("isolates identities and reports the remaining wait", () => {
  const check = requestLimit(1);
  expect(check("one", 0)).toBeUndefined();
  const blocked = check("one", 1000);
  expect(blocked?.status).toBe(429);
  expect(blocked?.headers.get("retry-after")).toBe("59");
  expect(check("two", 1000)).toBeUndefined();
  expect(check("one", 60000)).toBeUndefined();
});

it("answers a page file from an older version with 404 instead of the app", async () => {
  const app = new Hono().get(
    "*",
    serveWeb(fileURLToPath(new URL("../../web", import.meta.url)), "https://example.com"),
  );
  expect((await app.request("/assets/Shell-old.js")).status).toBe(404);
  expect((await app.request("/docs/tools")).status).toBe(200);
});
