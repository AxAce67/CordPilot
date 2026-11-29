import type { StoredTicketType } from "@cordpilot/core";
import { PermissionFlagsBits } from "discord.js";
import { describe, expect, it } from "vitest";
import { channelName, channelOverwrites, customId, isStaff, parseCustomId } from "../src/tickets/logic";
import { renderTranscript } from "../src/tickets/transcript";

const type = { key: "support", naming: "number", staffRoleIds: ["staff"] } as unknown as StoredTicketType;

describe("ticket logic", () => {
  it("names channels by number or a sanitized username", () => {
    expect(channelName(type, 42, "x")).toBe("support-0042");
    expect(channelName({ ...type, naming: "username" }, 7, "Taro Yamada!!")).toBe("support-taro-yamada");
    expect(channelName({ ...type, naming: "username" }, 7, "!!!")).toBe("support-0007");
  });

  it("lets only the opener, staff and the bot see the ticket", () => {
    const ow = channelOverwrites("g", "bot", "u1", type);
    expect(ow[0]).toMatchObject({ id: "g", deny: [PermissionFlagsBits.ViewChannel] });
    expect(ow.map((o) => o.id)).toEqual(["g", "staff", "u1", "bot"]);
    expect(ow.find((o) => o.id === "bot")).toMatchObject({ allow: expect.arrayContaining([PermissionFlagsBits.ManageChannels]) });
  });

  it("treats staff roles and server managers as staff", () => {
    expect(isStaff(["staff"], 0n, type)).toBe(true);
    expect(isStaff([], PermissionFlagsBits.ManageGuild, type)).toBe(true);
    expect(isStaff(["other"], PermissionFlagsBits.SendMessages, type)).toBe(false);
  });

  it("round-trips custom IDs and ignores foreign ones", () => {
    expect(parseCustomId("tk:open:main:support")).toEqual({ kind: "open", panel: "main", type: "support" });
    expect(parseCustomId(customId.ticket("claim", "abc"))).toEqual({ kind: "ticket", action: "claim", ticketId: "abc" });
    expect(parseCustomId("cp:approve:x")).toBeUndefined();
    expect(parseCustomId("tk:hack:abc")).toBeUndefined();
  });

  it("escapes user content in transcripts and drops unsafe links", () => {
    const html = renderTranscript({ guild: "G", ticket: "#0001", type: "質問", opener: "u" }, [
      {
        author: "<script>",
        avatarUrl: "javascript:alert(1)",
        bot: false,
        at: new Date(0),
        content: "<img onerror=x>\nline2",
        attachments: [{ name: "a.png", url: "javascript:x" }],
        embeds: [],
      },
    ]);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img onerror");
    expect(html).toContain("&lt;img onerror=x&gt;<br>line2");
    expect(html).not.toContain("javascript:");
  });
});
