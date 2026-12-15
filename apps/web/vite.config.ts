import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = "http://localhost:4310";
// The API rejects writes whose Origin is not its own public URL.
const target = { target: api, headers: { origin: api } };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { "/api": target, "/mcp": target, "/.well-known": target } },
});
