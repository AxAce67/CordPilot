import { createContext, useContext, useEffect, useState } from "react";
import { api, ApiError, guildApi, preferFresh } from "../../api";

type Entry<T> = { promise: Promise<T>; value?: T; expires: number };

export function cached<T, K = void>(fetcher: (key: K) => Promise<T>, ttl = 30_000) {
  const entries = new Map<K, Entry<T>>();
  function current(key: K) {
    const entry = entries.get(key);
    return entry && entry.expires > Date.now() ? entry : undefined;
  }
  function get(key: K) {
    const hit = current(key);
    if (hit) return hit.promise;
    const entry: Entry<T> = { promise: fetcher(key), expires: Infinity };
    if (entries.size >= 16) entries.delete(entries.keys().next().value!);
    entries.set(key, entry);
    entry.promise.then(
      (value) => {
        entry.value = value;
        entry.expires = Date.now() + ttl;
      },
      () => {
        if (entries.get(key) === entry) entries.delete(key);
      },
    );
    return entry.promise;
  }
  return { get, peek: (key: K) => current(key)?.value, clear: () => entries.clear() };
}

export function useRead<K, T>(source: ReturnType<typeof cached<T, K>>, key: K, revision = 0, section = "") {
  const [result, set] = useState<{ key: K; revision: number; data?: T; error?: number }>();
  useEffect(() => {
    let active = true;
    source.get(key).then(
      (data) => {
        if (active) set({ key, revision, data });
      },
      (e) => {
        if (active) set({ key, revision, error: e instanceof ApiError ? e.status : 500 });
      },
    );
    return () => {
      active = false;
    };
  }, [source, key, revision, section]);
  const match = result?.key === key ? result : undefined;
  const data = match?.data ?? source.peek(key);
  const pending = !match || match.revision !== revision;
  return {
    data,
    loaded: match?.revision ?? revision,
    pending: pending && (data === undefined || !!match),
    error: pending ? undefined : match.error,
  };
}

export function sessionReads() {
  return { me: cached(api.me), guilds: cached(api.guilds) };
}

export function guildReads(id: string) {
  const client = guildApi(id);
  const lists = cached((page: number) => client.list(page || 1, page === 0), 10_000);
  const listKey = (page: number) => (page === 1 && lists.peek(0) ? 0 : page);
  const reads = {
    management: cached(client.management),
    security: cached(client.security),
    automation: cached(client.automation),
    activity: cached(client.activity, 10_000),
    stats: cached(client.stats),
    serverStats: cached(client.serverStats),
    events: cached(client.events, 10_000),
    giveaways: cached(client.giveaways, 10_000),
    levels: cached(client.levels, 10_000),
    tickets: cached((key: string) => {
      const [status, page] = key.split("/");
      return client.ticketList(status!, Number(page));
    }, 10_000),
    overview: {
      get: (page: number) => lists.get(listKey(page)),
      peek: (page: number) => lists.peek(listKey(page)),
      clear: lists.clear,
    },
  };
  return {
    ...reads,
    clear: () => {
      preferFresh();
      Object.values(reads).forEach((read) => read.clear());
    },
  };
}

export const SessionReads = createContext<ReturnType<typeof sessionReads> | null>(null);
export const GuildReads = createContext<ReturnType<typeof guildReads> | null>(null);
export const useGuildReads = () => useContext(GuildReads)!;
export const useServers = () => useRead(useContext(SessionReads)!.guilds, undefined);
export const useAccount = () => useRead(useContext(SessionReads)!.me, undefined);
