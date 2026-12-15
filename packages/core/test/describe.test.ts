import { describe, expect, it } from "vitest";
import { describeChanges } from "../src/plan/describe";

const names = {
  channels: [{ id: "100000000000000001", name: "welcome" }],
  roles: [{ id: "200000000000000001", name: "Member" }],
} as never;

describe("describeChanges", () => {
  it("describes settings in words with channel and role names", () => {
    const lines = describeChanges(
      "community",
      { joinRole: undefined, welcome: undefined, panels: [] },
      {
        joinRole: "200000000000000001",
        welcome: { channelId: "100000000000000001", title: "ようこそ", description: "", color: "#5865F2" },
        panels: [],
      },
      names,
    );
    expect(lines).toEqual([
      "参加時に付けるロール: @Member",
      "参加時の通知: オン",
      "参加時の通知 › 投稿先: #welcome",
      "参加時の通知 › タイトル: 「ようこそ」",
      "参加時の通知 › 色: #5865f2",
    ]);
  });

  it("shows before and after for changed values and never raw JSON", () => {
    const lines = describeChanges(
      "security",
      { spam: "off", minutes: 10, domains: [], dm: false },
      { spam: "delete", minutes: 30, domains: ["bad.example"], dm: true },
      names,
    );
    expect(lines).toEqual([
      "連投・重複投稿: オフ → 投稿を削除",
      "隔離時間（分）: 10 → 30",
      "対象のドメイン: なし → 「bad.example」",
      "本人へのDM: オフ → オン",
    ]);
    expect(lines.join()).not.toMatch(/[{}[\]]/);
  });

  it("names list items and reports removals", () => {
    const before = {
      commands: [{ name: "rules", description: "ルール", argument: false, cooldown: 0, reply: { body: "a" } }],
    };
    expect(describeChanges("automation", before, { commands: [] }, names)).toEqual(["コマンド › /rules: 削除"]);
  });
});
