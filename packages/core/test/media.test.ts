import { describe, expect, it } from "vitest";
import { checkMediaUrl, fetchMedia, isPublicAddress } from "../src/media";

describe("image fetching guards", () => {
  it("rejects private, loopback, link-local and mapped addresses", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "172.20.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:127.0.0.1",
    ])
      expect(isPublicAddress(ip), ip).toBe(false);
    for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) expect(isPublicAddress(ip), ip).toBe(true);
  });

  it("only allows plain https URLs", () => {
    expect(checkMediaUrl("http://example.com/a.png")).toContain("https");
    expect(checkMediaUrl("https://user:pw@example.com/a.png")).toContain("認証情報");
    expect(checkMediaUrl("https://169.254.169.254/latest")).toContain("内部ネットワーク");
    expect(checkMediaUrl("https://[::1]/a.png")).toContain("内部ネットワーク");
    expect(checkMediaUrl("https://example.com/a.png")).toBeUndefined();
  });

  it("refuses to connect when a hostname resolves to a private address", async () => {
    await expect(fetchMedia("https://localhost/x.png", { maxBytes: 1000, formats: ["png"] })).rejects.toThrow(
      "内部ネットワーク",
    );
  });
});
