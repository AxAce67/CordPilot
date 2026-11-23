#!/usr/bin/env node
// Must never write to stdout: it is the MCP channel.
import { existsSync } from "node:fs";
import { register } from "tsx/esm/api";

const envFile = new URL("../../../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

register();
await import("../src/index.ts");
