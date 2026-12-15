import { expect, it } from "vitest";
import { dueNotices } from "../src/automation/events";
import { Counter } from "../src/stats";

const MINUTE = 60_000;
const settings = { channel: "1", announce: true, reminders: [60, 10] };
const start = Date.parse("2026-12-20T21:00:00+09:00");
const keys = (created: number, now: number) => dueNotices(settings, { id: "e", created, start }, now).map((n) => n.key);

it("announces new events, reminds before the start and skips what is long past", () => {
  const created = start - 600 * MINUTE;
  expect(keys(created, created + MINUTE)).toEqual(["event:e"]);
  expect(keys(created, created + 61 * MINUTE)).toEqual([]);
  expect(keys(created, start - 59 * MINUTE)).toEqual([`event:e:${start}:60`]);
  expect(keys(created, start - 49 * MINUTE)).toEqual([]);
  expect(keys(created, start - 9 * MINUTE)).toEqual([`event:e:${start}:10`]);
  expect(keys(created, start)).toEqual([]);
});

it("does not remind about a time before the event existed", () => {
  const created = start - 55 * MINUTE;
  expect(keys(created, created + MINUTE)).toEqual(["event:e"]);
});

it("adds up counts per channel and starts over once taken", () => {
  const counter = new Counter();
  const row = { guild: "g", channel: "c", messages: 1, voiceMinutes: 0 };
  counter.add(row);
  counter.add({ ...row, messages: 0, voiceMinutes: 2 });
  expect(counter.take()).toEqual([{ ...row, voiceMinutes: 2 }]);
  expect(counter.take()).toEqual([]);
});
