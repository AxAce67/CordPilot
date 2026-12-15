import { expect, it } from "vitest";
import { backgroundSettled, inBackground } from "../src/background";

it("waits for running work, including work started meanwhile and work that fails", async () => {
  const done: string[] = [];
  const later = (name: string) => new Promise<void>((r) => setTimeout(() => (done.push(name), r()), 10));
  inBackground(later("first").then(() => inBackground(later("second"))));
  inBackground(Promise.reject(new Error("failed")));
  await backgroundSettled();
  expect(done).toEqual(["first", "second"]);
});
