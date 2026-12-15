import { t } from "./i18n";
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );
}

export function redactSecrets(text: string) {
  return text
    .replace(/(?:https?:\/\/[^\s/"<>]+)?\/(?:api\/(?:v\d+\/)?)?webhooks\/\d+\/[^\s"<>]+/gi, "[redacted]")
    .replace(/\b(?:Bearer|Bot)\s+[\w.+~\/-]{16,}=*/gi, "[redacted]")
    .replace(/([?&](?:access_token|refresh_token|token|client_secret|code)=)[^&\s"]+/gi, "$1[redacted]");
}

export function safeFailure(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  return typeof code === "number" ? `Discord API error (${code})` : t("Something went wrong");
}

type Cached<V> = { at: number; value: Promise<V>; ready: boolean; refreshing: boolean };

export function revalidating<V>(freshMs: number, staleMs: number, size = 500) {
  const entries = new Map<string, Cached<V>>();
  const remember = (key: string, value: Promise<V>, ready = false) => {
    const entry: Cached<V> = { at: Date.now(), value, ready, refreshing: false };
    value.then(
      () => (entry.ready = true),
      () => entries.get(key) === entry && entries.delete(key),
    );
    entries.delete(key);
    entries.set(key, entry);
    if (entries.size > size) entries.delete(entries.keys().next().value!);
    return entry;
  };
  return (key: string, load: () => Promise<V>, maxAge = freshMs) => {
    const hit = entries.get(key);
    const age = hit ? Date.now() - hit.at : Infinity;
    if (hit && age < maxAge) return hit.value;
    if (!hit?.ready || maxAge < freshMs || age >= staleMs) return remember(key, load()).value;
    if (!hit.refreshing) {
      hit.refreshing = true;
      const next = load();
      // A failed refresh may mean access was revoked, so drop the stale copy instead of serving it again.
      next.then(
        () => entries.get(key) === hit && remember(key, next, true),
        () => entries.get(key) === hit && entries.delete(key),
      );
    }
    return hit.value;
  };
}

export const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;
const JST_MS = 9 * HOUR_MS;
export const jstDay = (time: number) => new Date(time + JST_MS).toISOString().slice(0, 10);
export const jstMidnight = (time: number) => new Date(Date.parse(jstDay(time)) - JST_MS);
