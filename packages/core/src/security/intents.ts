import { Routes, type APIApplication } from "discord-api-types/v10";
import type { Ctx } from "../access";
import { revalidating } from "../util";

const recent = new WeakMap<
  Ctx["rest"],
  ReturnType<typeof revalidating<{ members: boolean; messageContent: boolean }>>
>();
async function fetchIntentStatus(rest: Ctx["rest"]) {
  const app = (await rest.get(Routes.currentApplication())) as APIApplication;
  const flags = app.flags ?? 0;
  return { members: !!(flags & ((1 << 14) | (1 << 15))), messageContent: !!(flags & ((1 << 18) | (1 << 19))) };
}

export function intentStatus(rest: Ctx["rest"]) {
  let cache = recent.get(rest);
  if (!cache) {
    cache = revalidating(60_000, 3_600_000, 1);
    recent.set(rest, cache);
  }
  return cache("", () => fetchIntentStatus(rest));
}
