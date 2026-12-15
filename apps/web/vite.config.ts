import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const api = "http://localhost:4310";
// The API rejects writes whose Origin is not its own public URL.
const target = { target: api, headers: { origin: api } };

// Vite only replaces Node modules with empty ones, which breaks the page when it opens instead of the build.
const browserOnly: Plugin = {
  name: "browser-only",
  enforce: "pre",
  resolveId(id, importer) {
    if (id.startsWith("node:")) this.error(`${importer} uses ${id}, which browsers do not have`);
  },
};

export default defineConfig({
  plugins: [browserOnly, react(), tailwindcss()],
  server: { port: 5173, proxy: { "/api": target, "/mcp": target, "/.well-known": target } },
});
