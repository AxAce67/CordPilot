import { stateOf } from "../src/tickets/message";
import { actions, buttonDefault, isRatingButton, type StoredTicketType, type TicketsConfig } from "@cordpilot/core";
import { PermissionFlagsBits } from "discord.js";
import { describe, expect, it } from "vitest";
import { channelName, channelOverwrites, customId, isStaff, parseCustomId } from "../src/tickets/logic";
import { componentText, type Ticket } from "../src/tickets/runtime";
import { renderTranscript } from "../src/tickets/transcript";
import { closedDmView, logCardView, staffView, closeRequestView, closedView, ticketView } from "../src/tickets/views";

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
    expect(ow.find((o) => o.id === "bot")).toMatchObject({
      allow: expect.arrayContaining([PermissionFlagsBits.ManageChannels]),
    });
  });

  it("treats staff roles and server managers as staff", () => {
    expect(isStaff(["staff"], 0n, type)).toBe(true);
    expect(isStaff([], PermissionFlagsBits.ManageGuild, type)).toBe(true);
    expect(isStaff(["other"], PermissionFlagsBits.SendMessages, type)).toBe(false);
  });

  it("round-trips custom IDs and ignores foreign ones", () => {
    expect(parseCustomId("tk:open:main:support")).toEqual({ kind: "open", panel: "main", type: "support" });
    expect(parseCustomId(customId.ticket("claim", "abc"))).toEqual({
      kind: "ticket",
      action: "claim",
      ticketId: "abc",
    });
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
  } as unknown as Ticket;
  const config = {
    language: "ja",
    types: [{ key: "bug", label: "不具合の報告", staffRoleIds: ["s"], rating: true }],
  } as TicketsConfig;

  it("uses native embeds and preserves button identities", () => {
    const message = staffView(ticket, {
      ...config,
      templates: {
        staff: { title: "窓口 {number}", color: "#ff1122", buttons: { claim: { label: "開始", style: "success" } } },
      },
    });
    expect(message.embeds).toMatchObject([{ title: "窓口 #0042", color: 0xff1122 }]);
    expect(message.components[0]?.components[0]).toMatchObject({
      custom_id: `tk:claim:${ticket.id}`,
      label: "開始",
      style: 3,
    });
  });

  it("sends one embed with only action rows for each ticket message", () => {
    const closed: Ticket = { ...ticket, status: "closed", closedAt: new Date(60_000) };
    const views = [
      ticketView(ticket, config, "https://cdn.discordapp.com/x.png"),
      staffView(ticket, config),
      closeRequestView(ticket, config, new Date()),
      closedView(closed, config, { who: "staff", deleteAt: null, transcriptSaved: true }),
      logCardView(ticket, config),
      closedDmView(closed, config, "G", "t.html"),
    ];
    for (const view of views) {
      expect(view.embeds).toHaveLength(1);
      expect(view).not.toHaveProperty("flags");
      expect(view.components.length).toBeGreaterThan(0);
      expect(view.components.every((row) => row.type === 1)).toBe(true);
      expect(JSON.stringify(view)).not.toMatch(/\p{Extended_Pictographic}/u);
    }
    expect(views[0]!.embeds[0]?.description).toContain("対応待ち");
    expect(views[0]!.embeds[0]?.description).toContain("ログインできません");
    expect(stateOf({ ...ticket, claimedBy: "s1" })).toBe("active");
  });

  it("updates controls when ownership, resolution or feedback changes", () => {
    expect(JSON.stringify(ticketView(ticket, config))).not.toContain("tk:claim:");
    expect(JSON.stringify(staffView({ ...ticket, claimedBy: "s" }, config))).toContain("tk:unclaim:");
    expect(staffView({ ...ticket, status: "closed" }, config).components).toEqual([]);
    expect(closeRequestView(ticket, config, new Date(), "resolved").components).toEqual([]);
    expect(closedView(ticket, config, { reopenedBy: "s" }).components).toEqual([]);
    const rated = { ...ticket, rating: 4 };
    expect(JSON.stringify(closedDmView(rated, config, "G", null))).toContain("tk:comment:");
    expect(closedDmView({ ...rated, feedback: "ok" }, config, "G", null).components).toEqual([]);
  });

  it("reads Components V2 text for transcripts", () => {
    const message = {
      components: [
        {
          toJSON: () => ({
            type: 17,
            components: [
              { type: 10, content: "hello" },
              { type: 9, components: [{ type: 10, content: "world" }] },
            ],
          }),
        },
      ],
    };
    expect(componentText(message as never)).toEqual(["hello", "world"]);
  });

  it("routes every editable button to its original action", () => {
    for (const action of Object.values(actions).flat()) {
      if (action === "link") continue;
      if (isRatingButton(action)) {
        const score = action.slice(4);
        expect(parseCustomId(`tk:rate:abc:${score}`)).toEqual({ kind: "rate", ticketId: "abc", rating: Number(score) });
      } else {
        expect(parseCustomId(customId.ticket(action, "abc"))).toEqual({ kind: "ticket", action, ticketId: "abc" });
      }
    }
    expect(parseCustomId("tk:link:abc")).toBeUndefined();
  });

  it("keeps default labels when only the style changes", () => {
    for (const language of ["ja", "en"] as const) {
      const message = staffView(ticket, {
        ...config,
        language,
        templates: { staff: { buttons: { claim: { style: "danger" } } } },
      });
      expect(message.components[0]).toMatchObject({
        components: expect.arrayContaining([
          expect.objectContaining({ label: buttonDefault("claim", language).label, style: 4 }),
        ]),
      });
    }
  });

  it("parses rating buttons", () => {
    expect(parseCustomId("tk:rate:abc:5")).toEqual({ kind: "rate", ticketId: "abc", rating: 5 });
    expect(parseCustomId("tk:rate:abc:9")).toBeUndefined();
  });
});
