import type { StoredTicketType } from "@cordpilot/core";
import { PermissionFlagsBits } from "discord.js";
import { describe, expect, it } from "vitest";
import { channelName, channelOverwrites, customId, isStaff, parseCustomId } from "../src/tickets/logic";
import { componentText } from "../src/tickets/runtime";
import { renderTranscript } from "../src/tickets/transcript";
import { closedDmView, logCardView, staffView, stateOf, ticketView } from "../src/tickets/views";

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

describe("ticket views", () => {
  const ticket = {
    id: "00000000-0000-0000-0000-000000000001",
    guildId: "g",
    number: 42,
    typeKey: "bug",
    mode: "channel",
    channelId: "c",
    openerId: "u1",
    claimedBy: null,
    status: "open",
    answers: [{ label: "何が起きましたか？", value: "ログインできません" }],
    priority: "normal",
    closeRequest: null,
    createdAt: new Date(0),
    closedAt: null,
    firstResponseAt: null,
    rating: null,
    feedback: null,
  } as never;
  const bugType = { key: "bug", label: "不具合の報告", staffRoleIds: ["s"], rating: true } as never;
  const all = (c: { toJSON(): unknown }) => JSON.stringify(c.toJSON());

  it("never uses emoji and shows state in words and color", () => {
    const views = [
      ticketView(ticket, bugType, "ja", "https://cdn.discordapp.com/x.png"),
      staffView(ticket, "ja"),
      logCardView(ticket, bugType, "ja"),
      closedDmView({ ...(ticket as object), status: "closed", closedAt: new Date(60_000) } as never, bugType, "ja", "G", "t.html"),
    ];
    for (const v of views) expect(all(v)).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(all(views[0]!)).toContain("対応待ち");
    expect(stateOf({ ...(ticket as object), claimedBy: "s1" } as never)).toBe("active");
  });

  it("keeps staff-only controls out of the opener's message", () => {
    expect(all(ticketView(ticket, bugType, "ja", "https://x/y.png"))).not.toContain("tk:claim:");
    expect(all(staffView(ticket, "ja"))).toContain("tk:claim:");
  });

  it("reads Components V2 text for transcripts", () => {
    const message = { components: [{ toJSON: () => ({ type: 17, components: [{ type: 10, content: "hello" }, { type: 9, components: [{ type: 10, content: "world" }] }] }) }] };
    expect(componentText(message as never)).toEqual(["hello", "world"]);
  });

  it("parses rating buttons", () => {
    expect(parseCustomId("tk:rate:abc:5")).toEqual({ kind: "rate", ticketId: "abc", rating: 5 });
    expect(parseCustomId("tk:rate:abc:9")).toBeUndefined();
  });
});
