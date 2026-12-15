import { it, expect } from "vitest";
import { nextUrl } from "../src/pages/Login";
it("keeps login redirects on the current origin", () => {
  for (const next of ["//other.invalid", "/\\other.invalid", "/\t/other.invalid", "https://other.invalid"])
    expect(nextUrl(new URLSearchParams({ next }))).toBe("/dashboard");
  expect(nextUrl(new URLSearchParams({ next: "/dashboard/123?page=2" }))).toBe("/dashboard/123?page=2");
});
