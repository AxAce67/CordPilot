import { describe, expect, it, vi } from "vitest";
import { formatPlan, previewMarkdown, withLang, type Ctx, type Plan, type Snapshot, type Step } from "../src";
import { closeApproval } from "../src/approval";
import { parsePreview, replaceTimes } from "../src/format/preview";

const snap = {
  guild: { id: "1", name: "Test" },
  roles: [{ id: "2", name: "Member" }],
  channels: [{ id: "3", name: "news" }],
} as unknown as Snapshot;
const format = (...steps: Step[]) =>
  withLang("ja", () => formatPlan({ guildId: "1", steps, issues: [] } as Plan, snap));

describe("plan previews", () => {
  it("uses words instead of internal values", () => {
    expect(format({ op: "set_approval_mode", from: "always", mode: "off" })).toContain("毎回確認 → フルアクセス");
  });

  it("keeps line breaks in a message from looking like another change", () => {
    const out = format({
      op: "send_message",
      channelId: "3",
      channel: "news",
      body: { content: "hello\n- ロール削除「Member」", allowed_mentions: { parse: [] } },
    } as Step);
    expect(parsePreview(out).filter((b) => b.kind === "change")).toHaveLength(1);
  });

  it("lists what a post contains, including the roles and links of its buttons", () => {
    const summary = JSON.stringify({
      channel: "3",
      content: "Hi",
      controls: [
        { type: "role", label: "Join", role: "2" },
        { type: "link", label: "Site", url: "https://example.com/a_b" },
      ],
      at: "2026-12-17T04:44:49Z",
    });
    const out = format({ op: "publish", channelId: "3", summary });
    for (const part of [
      "#news",
      "Hi",
      "Join → @Member",
      "Site → https://example.com/a_b",
      "予約: 2026-12-17T04:44:49Z",
    ])
      expect(out).toContain(part);
    expect(out).not.toContain("{");
  });
});

describe("previews in Discord", () => {
  it("shows times in the reader's time zone, whatever offset they were written with", () => {
    expect(replaceTimes("2026-12-17T13:44:49+09:00 / 2026-12-17T04:44:49.000Z", (d) => String(+d / 1000))).toBe(
      "1797482689 / 1797482689",
    );
    expect(replaceTimes("2026-12-17", () => "x")).toBe("2026-12-17");
  });

  it("escapes markdown, keeps links and leaves out the server ID", () => {
    const out = previewMarkdown("# Test (1)\n\n# 変更 1件\n+ a **b** [x](https://example.com/a_b)\n      # c\n[x] bad");
    expect(out).toBe("**変更 1件**\n- **a \\*\\*b\\*\\* \\[x\\](https://example.com/a_b)**\n  - \\# c\n> bad");
  });

  it("cuts long previews between lines", () => {
    const out = previewMarkdown("# Test (1)\n" + "+ change\n".repeat(900));
    expect(out.length).toBeLessThan(4096);
    expect(
      out
        .split("\n")
        .slice(0, -1)
        .every((line) => line === "- **change**"),
    ).toBe(true);
  });
});

it("removes the buttons of a request that is over", async () => {
  const patch = vi.fn();
  const rest = { get: async () => ({ embeds: [{ title: "Test", color: 1 }] }), patch };
  const approval = { channelId: "10", messageId: "20", approverId: "30", expiresAt: "" };
  await closeApproval({ rest } as unknown as Ctx, approval, "over");
  expect(patch).toHaveBeenCalledWith("/channels/10/messages/20", {
    body: { content: "over", embeds: [{ title: "Test", color: 0x80848e }], components: [] },
  });
});
