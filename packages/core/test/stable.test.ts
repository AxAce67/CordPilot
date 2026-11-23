import { describe, expect, it } from "vitest";
import { stableStringify } from "../src";

describe("stableStringify", () => {
  it("ignores key order (as jsonb reorders keys)", () => {
    expect(stableStringify([{ op: "x", name: "a", changes: { b: 1, a: [2] } }])).toBe(
      stableStringify([{ changes: { a: [2], b: 1 }, name: "a", op: "x" }]),
    );
    expect(stableStringify([1, 2])).not.toBe(stableStringify([2, 1]));
  });
});
