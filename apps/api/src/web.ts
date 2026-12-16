import { readdir, readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants } from "node:zlib";
import type { Context } from "hono";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
};

const COMPRESSIBLE = new Set([".js", ".css", ".svg", ".json", ".txt"]);
const compressed = new Map<string, Promise<Buffer>>();
const squeeze = promisify(brotliCompress);
function brotli(file: string, body?: Buffer) {
  let out = compressed.get(file);
  if (!out) {
    out = (body ? Promise.resolve(body) : readFile(file)).then((b) =>
      squeeze(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }),
    );
    out.catch(() => compressed.delete(file));
    compressed.set(file, out);
  }
  return out;
}

// Serves the built web app; unknown paths get index.html so client-side routes work on reload.
export function serveWeb(root: string, publicUrl: string) {
  const base = normalize(root + sep);
  void readdir(join(base, "assets"))
    .then(async (names) => {
      for (const name of names)
        if (COMPRESSIBLE.has(extname(name))) await brotli(join(base, "assets", name)).catch(() => null);
    })
    .catch(() => null);
  return async (c: Context) => {
    const path = decodeURIComponent(new URL(c.req.url).pathname);
    if (/^\/(api|mcp|\.well-known|healthz)(\/|$)/.test(path)) return c.notFound();
    const file = normalize(join(base, path));
    if (file.startsWith(base) && extname(file)) {
      const asset = path.startsWith("/assets/");
      const cached = asset && compressed.has(file);
      const body = cached ? null : await readFile(file).catch(() => null);
      if (body || cached) {
        const headers: Record<string, string> = {
          "content-type": TYPES[extname(file)] ?? "application/octet-stream",
          "cache-control": asset ? "public, max-age=31536000, immutable" : "public, max-age=3600",
          vary: "accept-encoding",
        };
        // Hashed asset names never change content, so each one is compressed once and kept.
        if (asset && COMPRESSIBLE.has(extname(file)) && /\bbr\b/.test(c.req.header("accept-encoding") ?? ""))
          return c.body(new Uint8Array(await brotli(file, body ?? undefined)), 200, {
            ...headers,
            "content-encoding": "br",
          });
        return c.body(new Uint8Array(body ?? (await readFile(file))), 200, headers);
      }
      if (asset) return c.notFound();
    }
    const index = await readFile(join(base, "index.html"), "utf8").catch(() => null);
    if (!index) return c.text("web app is not built: run `pnpm --filter @cordpilot/web build`", 503);
    // Link previews need absolute URLs, and the public address is only known when the server starts.
    return c.body(index.replaceAll("%PUBLIC_URL%", publicUrl), 200, {
      "content-type": TYPES[".html"]!,
      "cache-control": "no-cache",
    });
  };
}
