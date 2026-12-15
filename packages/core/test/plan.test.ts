import { ChannelType } from "discord-api-types/v10";
import { describe, expect, it } from "vitest";
import {
  ALL_PERMISSIONS,
  buildPlan,
  exportSpec,
  formatPlan,
  hasErrors,
  ServerSpecSchema,
  serverStructure,
  summarize,
  toBits,
  type ServerSpecInput,
  type SnapChannel,
  type SnapRole,
  type Snapshot,
} from "../src";
import { arrange } from "../src/plan/order";

const id = (n: number) => `1000000000000${String(n).padStart(5, "0")}`;
const G = id(0);
const MEMBER = id(300);
const OWNER = id(301);
const MOD = id(302);
const BOT_ROLE = id(350);
const INFO = id(400);
const RULES = id(401);
const GENERAL = id(402);

const role = (n: number, name: string, position: number, extra: Partial<SnapRole> = {}): SnapRole => ({
  id: id(n),
  name,
  color: 0,
  hoist: false,
  mentionable: false,
  permissions: "0",
  position,
  managed: false,
  unicodeEmoji: null,
  ...extra,
});
const channel = (
  n: number,
  name: string,
  type: number,
  parentId: string | null,
  position: number,
  extra: Partial<SnapChannel> = {},
): SnapChannel => ({
  id: id(n),
  name,
  type,
  parentId,
  position,
  raw: {},
  overwrites: [],
  ...extra,
});

const guild = (over: Partial<Snapshot["guild"]> = {}): Snapshot["guild"] => ({
  id: G,
  name: "Test",
  ownerId: "1",
  features: [],
  raw: {
    name: "Test",
    description: null,
    verification_level: 0,
    default_message_notifications: 0,
    explicit_content_filter: 0,
    afk_channel_id: null,
    afk_timeout: 300,
    system_channel_id: GENERAL,
    rules_channel_id: null,
    public_updates_channel_id: null,
    safety_alerts_channel_id: null,
    preferred_locale: "en-US",
    premium_progress_bar_enabled: false,
    system_channel_flags: 0,
  },
  ...over,
});

function snap(over: Partial<Snapshot> = {}): Snapshot {
  return {
    guild: guild(),
    bot: {
      userId: "2",
      permissions: toBits(["ManageRoles", "ManageChannels", "ViewChannel", "SendMessages"]).toString(),
      topRole: { id: BOT_ROLE, position: 5 },
    },
    roles: [
      role(0, "@everyone", 0, { permissions: toBits(["ViewChannel", "SendMessages"]).toString() }),
      role(300, "Member", 1),
      role(301, "Owner", 9, { hoist: true }),
      role(302, "Mod", 3),
    ],
    channels: [
      channel(400, "Info", ChannelType.GuildCategory, null, 0),
      channel(401, "rules", ChannelType.GuildText, INFO, 0, { raw: { topic: "" } }),
      channel(402, "general", ChannelType.GuildText, null, 1),
    ],
    emojis: [],
    stickers: [],
    automod: [],
    welcomeScreen: null,
    onboarding: null,
    sounds: [],
    widget: { enabled: false, channelId: null },
    ...over,
  };
}

const plan = (s: ServerSpecInput, sn = snap()) => buildPlan(sn, ServerSpecSchema.parse(s));
const messages = (p: ReturnType<typeof plan>) => p.issues.map((i) => i.message).join("\n");
const admin = ALL_PERMISSIONS.toString();

describe("arrange", () => {
  it("reorders declared keys within their own slots", () => {
    expect(arrange(["a", "b", "c", "d"], ["d", "b"])).toEqual(["a", "d", "c", "b"]);
  });
  it("inserts new keys after the previous declared key, or before the next one", () => {
    expect(arrange(["a", "b", "c"], ["b", "x"])).toEqual(["a", "b", "x", "c"]);
    expect(arrange(["a", "b", "c"], ["x", "b"])).toEqual(["a", "x", "b", "c"]);
    expect(arrange(["a"], ["x", "y"])).toEqual(["a", "x", "y"]);
  });
});

describe("buildPlan", () => {
  it("is a no-op when the spec matches the server", () => {
    const p = plan({ categories: [{ name: "Info", channels: [{ name: "rules" }] }], channels: [{ name: "general" }] });
    expect(p).toEqual({ guildId: G, steps: [], issues: [] });
  });

  it("round-trips: an exported spec plans to no changes", () => {
    const sn = snap();
    sn.channels.push(
      channel(410, "general", ChannelType.GuildVoice, INFO, 1, { raw: { bitrate: 96000, user_limit: 5 } }),
      channel(411, "general", ChannelType.GuildVoice, INFO, 2),
      channel(412, "forum", ChannelType.GuildForum, null, 3, {
        raw: { available_tags: [{ id: id(900), name: "bug", emoji_name: "🐛", moderated: false }], flags: 16 },
      }),
    );
    sn.channels[1]!.overwrites = [{ id: id(999), type: 1, allow: "1024", deny: "0" }];
    expect(buildPlan(sn, ServerSpecSchema.parse(exportSpec(sn)))).toEqual({ guildId: G, steps: [], issues: [] });
  });

  it("creates roles, categories and channels in dependency order", () => {
    const p = plan({
      roles: [{ name: "Staff", color: "#ff0000", permissions: ["ViewChannel"] }],
      categories: [
        {
          name: "Staff Room",
          overwrites: [
            { target: "@everyone", deny: ["ViewChannel"] },
            { target: "Staff", allow: ["ViewChannel"] },
          ],
          channels: [{ name: "Staff Chat" }, { name: "Staff Voice", type: "voice" }],
        },
      ],
    });
    expect(hasErrors(p)).toBe(false);
    expect(p.steps.map((s) => s.op)).toEqual(["create_role", "create_channel", "create_channel", "create_channel"]);
    expect(p.steps[0]).toMatchObject({ name: "Staff", body: { name: "Staff", color: 0xff0000 } });
    expect(p.steps[1]).toMatchObject({
      ref: "category:Staff Room",
      overwrites: [{ target: { kind: "role", id: G } }, { target: { kind: "newRole", name: "Staff" } }],
    });
    expect(p.steps[2]).toMatchObject({ name: "staff-chat", parent: { kind: "new", ref: "category:Staff Room" } });
    expect(p.steps[3]).toMatchObject({ name: "Staff Voice", type: ChannelType.GuildVoice });
  });

  it("matches text channels by Discord-normalized name", () => {
    expect(plan({ channels: [{ name: "General", topic: "hello" }] }).steps).toEqual([
      {
        op: "update_channel",
        channelId: GENERAL,
        name: "general",
        type: ChannelType.GuildText,
        body: { topic: "hello" },
      },
    ]);
  });

  it("moves an existing channel into a declared category and places it explicitly", () => {
    const p = plan({ categories: [{ name: "Info", channels: [{ name: "general" }] }] });
    expect(p.steps[0]).toEqual({
      op: "update_channel",
      channelId: GENERAL,
      name: "general",
      type: ChannelType.GuildText,
      body: {},
      parent: { kind: "existing", id: INFO },
    });
    expect(p.steps[1]).toMatchObject({ op: "reorder_channels" });
  });

  it("keeps unmentioned member overwrites, and replaces or removes mentioned ones", () => {
    const sn = snap();
    sn.channels[2]!.overwrites = [
      { id: id(998), type: 1, allow: "1024", deny: "0" },
      { id: id(999), type: 1, allow: "1024", deny: "0" },
    ];
    const p = plan(
      {
        channels: [
          {
            name: "general",
            overwrites: [
              { target: "Member", deny: ["SendMessages"] },
              { target: `member:${id(998)}`, allow: [], deny: [] },
            ],
          },
        ],
      },
      sn,
    );
    const step = p.steps[0]!;
    expect(step.op === "update_channel" && step.overwrites).toEqual([
      { target: { kind: "role", id: MEMBER }, allow: "0", deny: toBits(["SendMessages"]).toString() },
      { target: { kind: "member", id: id(999) }, allow: "1024", deny: "0" },
    ]);
  });

  it("syncs a channel's overwrites with its category", () => {
    const sn = snap();
    sn.channels[0]!.overwrites = [{ id: G, type: 0, allow: "0", deny: toBits(["ViewChannel"]).toString() }];
    const p = plan({ categories: [{ name: "Info", channels: [{ name: "rules", syncPermissions: true }] }] }, sn);
    const step = p.steps[0]!;
    expect(step.op === "update_channel" && step.overwrites).toEqual([
      { target: { kind: "role", id: G }, allow: "0", deny: toBits(["ViewChannel"]).toString() },
    ]);
    expect(hasErrors(plan({ channels: [{ name: "general", syncPermissions: true }] }))).toBe(true);
  });

  describe("channel settings", () => {
    it("diffs type-specific settings and ignores ones that do not apply", () => {
      const sn = snap();
      sn.channels.push(
        channel(420, "Lounge", ChannelType.GuildVoice, null, 2, { raw: { bitrate: 64000, user_limit: 0 } }),
      );
      const p = plan({ channels: [{ name: "Lounge", type: "voice", userLimit: 10, bitrate: 64000, topic: "x" }] }, sn);
      expect(p.steps).toEqual([
        {
          op: "update_channel",
          channelId: id(420),
          name: "Lounge",
          type: ChannelType.GuildVoice,
          body: { user_limit: 10 },
        },
      ]);
      expect(messages(p)).toContain("「トピック」を設定できない");
    });

    it("keeps forum tag IDs and toggles the require-tag flag", () => {
      const sn = snap();
      sn.channels.push(
        channel(430, "help", ChannelType.GuildForum, null, 2, {
          raw: { available_tags: [{ id: id(901), name: "bug", emoji_name: null, moderated: false }], flags: 0 },
        }),
      );
      const p = plan(
        {
          channels: [
            { name: "help", type: "forum", tags: [{ name: "bug" }, { name: "idea", emoji: "💡" }], requireTag: true },
          ],
        },
        sn,
      );
      const step = p.steps[0]!;
      expect(step.op === "update_channel" && step.body).toEqual({
        available_tags: [
          { id: id(901), name: "bug", emoji_name: null, emoji_id: null, moderated: false },
          { id: undefined, name: "idea", emoji_name: "💡", emoji_id: null, moderated: false },
        ],
        flags: 16,
      });
    });

    it("converts text to announcement only in community servers", () => {
      expect(hasErrors(plan({ channels: [{ id: GENERAL, name: "general", type: "announcement" }] }))).toBe(true);
      const community = snap({ guild: guild({ features: ["NEWS"] }) });
      const p = plan({ channels: [{ id: GENERAL, name: "general", type: "announcement" }] }, community);
      expect(p.steps).toEqual([
        {
          op: "update_channel",
          channelId: GENERAL,
          name: "general",
          type: ChannelType.GuildText,
          body: { type: ChannelType.GuildAnnouncement },
        },
      ]);
    });
  });

  describe("server settings", () => {
    it("diffs settings and resolves channel references, including channels created in the same plan", () => {
      const p = plan({
        channels: [{ name: "AFK", type: "voice" }],
        guild: {
          name: "Test",
          verificationLevel: "medium",
          afkChannel: "AFK",
          systemChannel: "general",
          systemMessages: { setupTips: false },
        },
      });
      expect(messages(p)).toContain("ManageGuild");
      expect(p.steps.at(-1)).toEqual({
        op: "update_guild",
        body: { verification_level: 2, system_channel_flags: 4 },
        channels: { afk_channel_id: { kind: "new", ref: "root/2/AFK" } },
      });
    });

    it("validates community requirements and community-only fields", () => {
      expect(messages(plan({ guild: { rulesChannel: "general" } }))).toContain("コミュニティサーバーでのみ");
      expect(messages(plan({ guild: { community: true } }))).toContain("ルールチャンネル");
      const p = plan(
        {
          channels: [{ name: "rules" }, { name: "mod-updates" }],
          guild: {
            community: true,
            verificationLevel: "low",
            contentFilter: "everyone",
            rulesChannel: "rules",
            publicUpdatesChannel: "mod-updates",
          },
        },
        snap({ bot: { userId: "2", permissions: admin, topRole: { id: BOT_ROLE, position: 5 } } }),
      );
      expect(messages(p)).toBe("");
      expect(p.steps.at(-1)).toMatchObject({ op: "update_guild", body: { features: ["COMMUNITY"] } });
    });

    it("rejects channels of the wrong kind", () => {
      expect(messages(plan({ guild: { afkChannel: "general" } }))).toContain("見つかりません");
    });
  });

  describe("ordering", () => {
    it("reorders roles in the listed order without touching undeclared ones", () => {
      const p = plan({ roles: [{ name: "Member" }, { name: "Mod" }] });
      expect(p.steps).toEqual([
        {
          op: "reorder_roles",
          order: [
            { kind: "role", id: OWNER },
            { kind: "role", id: MEMBER },
            { kind: "role", id: MOD },
          ],
        },
      ]);
    });

    it("places a new role right below the role listed before it", () => {
      const p = plan({ roles: [{ name: "Mod" }, { name: "Helper" }] });
      expect(p.steps.at(-1)).toEqual({
        op: "reorder_roles",
        order: [
          { kind: "role", id: OWNER },
          { kind: "role", id: MOD },
          { kind: "newRole", name: "Helper" },
          { kind: "role", id: MEMBER },
        ],
      });
    });

    it("does not reorder when new roles simply go to the bottom", () => {
      expect(plan({ roles: [{ name: "Member" }, { name: "Newbie" }] }).steps.map((s) => s.op)).toEqual(["create_role"]);
    });

    it("reorders roles below the bot even when positions are tied", () => {
      const tied = snap({ bot: { userId: "2", permissions: admin, topRole: { id: BOT_ROLE, position: 1 } } });
      tied.roles = [tied.roles[0]!, role(350, "Bot", 1, { managed: true }), role(360, "A", 1), role(370, "B", 1)];
      expect(plan({ roles: [{ name: "B" }, { name: "A" }] }, tied)).toEqual({
        guildId: G,
        steps: [
          {
            op: "reorder_roles",
            order: [
              { kind: "role", id: BOT_ROLE },
              { kind: "role", id: id(370) },
              { kind: "role", id: id(360) },
            ],
          },
        ],
        issues: [],
      });
    });

    it("refuses to move roles above the bot", () => {
      expect(messages(plan({ roles: [{ name: "Member" }, { name: "Owner" }] }))).toContain("並び替えできません");
    });

    it("reorders categories and channels within a category", () => {
      const sn = snap();
      sn.channels.push(
        channel(403, "Talk", ChannelType.GuildCategory, null, 1),
        channel(404, "news", ChannelType.GuildText, INFO, 1),
      );
      const p = plan(
        { categories: [{ name: "Talk" }, { name: "Info", channels: [{ name: "news" }, { name: "rules" }] }] },
        sn,
      );
      expect(p.steps).toEqual([
        {
          op: "reorder_channels",
          groups: [
            {
              label: "カテゴリ",
              channels: [
                { kind: "existing", id: id(403) },
                { kind: "existing", id: INFO },
              ],
            },
            {
              label: "カテゴリ「Info」のテキストチャンネル",
              channels: [
                { kind: "existing", id: id(404) },
                { kind: "existing", id: RULES },
              ],
            },
          ],
        },
      ]);
    });
  });

  describe("permissions", () => {
    it("refuses to grant permissions the bot does not have", () => {
      expect(messages(plan({ roles: [{ name: "Helper", permissions: ["BanMembers"] }] }))).toContain("BanMembers");
    });

    it("allows anything when the bot is Administrator, warning about dangerous grants", () => {
      const p = plan(
        { roles: [{ name: "Helper", permissions: ["BanMembers"] }] },
        snap({ bot: { userId: "2", permissions: admin, topRole: { id: BOT_ROLE, position: 5 } } }),
      );
      expect(hasErrors(p)).toBe(false);
      expect(p.issues).toContainEqual(expect.objectContaining({ level: "warning" }));
    });

    it("warns about dangerous permissions only when newly granted", () => {
      const sn = snap();
      sn.roles[1]!.permissions = toBits(["BanMembers"]).toString();
      expect(plan({ roles: [{ name: "Member", permissions: ["BanMembers"] }] }, sn).issues).toEqual([]);
    });

    it("refuses to edit or delete roles above the bot", () => {
      expect(hasErrors(plan({ roles: [{ name: "Owner", hoist: false }] }))).toBe(true);
      expect(hasErrors(plan({ delete: { roles: ["Owner"] } }))).toBe(true);
      expect(hasErrors(plan({ delete: { roles: ["@everyone"] } }))).toBe(true);
    });

    it("breaks position ties by role ID like Discord does", () => {
      const sn = snap({ bot: { userId: "2", permissions: admin, topRole: { id: BOT_ROLE, position: 1 } } });
      sn.roles.push(role(360, "Newer", 1), role(340, "Older", 1));
      expect(hasErrors(plan({ delete: { roles: ["Newer"] } }, sn))).toBe(false);
      expect(hasErrors(plan({ delete: { roles: ["Older"] } }, sn))).toBe(true);
    });

    it("requires boost level 2 for role icons", () => {
      expect(messages(plan({ roles: [{ name: "Member", icon: "⭐" }] }))).toContain("ブースト");
      const boosted = snap({ guild: guild({ features: ["ROLE_ICONS"] }) });
      expect(plan({ roles: [{ name: "Member", icon: "⭐" }] }, boosted).steps).toEqual([
        { op: "update_role", roleId: MEMBER, name: "Member", body: { unicode_emoji: "⭐" } },
      ]);
    });

    it("errors on unknown overwrite targets and missing manage permissions", () => {
      expect(
        hasErrors(plan({ channels: [{ name: "x", overwrites: [{ target: "Nope", deny: ["ViewChannel"] }] }] })),
      ).toBe(true);
      const weak = snap({ bot: { userId: "2", permissions: "0", topRole: { id: BOT_ROLE, position: 5 } } });
      expect(messages(plan({ channels: [{ name: "x" }] }, weak))).toContain("ManageChannels");
    });

    describe("with an actor (remote user)", () => {
      const withActor = (actor: Snapshot["actor"]) =>
        snap({ bot: { userId: "2", permissions: admin, topRole: { id: BOT_ROLE, position: 10 } }, actor });

      it("blocks what the user could not do in Discord themselves", () => {
        const weak = withActor({
          userId: "5",
          permissions: toBits(["ManageChannels"]).toString(),
          topRole: { id: id(360), position: 2 },
        });
        const m = messages(
          plan({ roles: [{ name: "Helper", permissions: ["BanMembers"] }], delete: { roles: ["Owner"] } }, weak),
        );
        expect(m).toContain("あなたが持っていない権限は付与できません (BanMembers)");
        expect(m).toContain("あなたに「ロールの管理 (ManageRoles)」権限がありません");
        expect(m).toContain("あなたの最上位ロール以上の位置にある");
      });

      it("lets the guild owner manage any role", () => {
        expect(
          hasErrors(
            plan(
              { roles: [{ name: "Member", hoist: true }] },
              withActor({ userId: "1", permissions: admin, topRole: null }),
            ),
          ),
        ).toBe(false);
      });
    });
  });

  describe("matching and ids", () => {
    it("reports duplicate names instead of guessing", () => {
      const sn = snap();
      sn.channels.push(
        channel(410, "general", ChannelType.GuildVoice, INFO, 1),
        channel(411, "general", ChannelType.GuildVoice, INFO, 2),
      );
      const p = plan({ categories: [{ name: "Info", channels: [{ name: "general", type: "voice" }] }] }, sn);
      expect(messages(p)).toContain("IDで指定");
      expect(p.steps).toEqual([]);
    });

    it("renames by id", () => {
      const p = plan({
        roles: [{ id: MEMBER, name: "Members" }],
        categories: [{ id: INFO, name: "Information", channels: [{ id: RULES, name: "Server Rules" }] }],
      });
      expect(hasErrors(p)).toBe(false);
      expect(p.steps).toEqual([
        { op: "update_role", roleId: MEMBER, name: "Member", body: { name: "Members" } },
        {
          op: "update_channel",
          channelId: INFO,
          name: "Info",
          type: ChannelType.GuildCategory,
          body: { name: "Information" },
        },
        {
          op: "update_channel",
          channelId: RULES,
          name: "rules",
          type: ChannelType.GuildText,
          body: { name: "server-rules" },
        },
      ]);
    });

    it("resolves overwrite targets by role id and by a renamed role's new name", () => {
      const p = plan({
        roles: [{ id: MEMBER, name: "Members" }],
        channels: [{ name: "general", overwrites: [{ target: "Members", deny: ["SendMessages"] }] }],
      });
      const step = p.steps.find((s) => s.op === "update_channel");
      expect(step?.op === "update_channel" && step.overwrites?.[0]?.target).toEqual({ kind: "role", id: MEMBER });
      const dup = plan({
        channels: [
          {
            name: "general",
            overwrites: [
              { target: "Member", deny: ["SendMessages"] },
              { target: MEMBER, allow: ["ViewChannel"] },
            ],
          },
        ],
      });
      expect(messages(dup)).toContain("重複");
    });

    it("errors on unknown ids and unsupported type changes", () => {
      expect(hasErrors(plan({ channels: [{ id: id(99999), name: "x" }] }))).toBe(true);
      expect(hasErrors(plan({ channels: [{ id: GENERAL, name: "general", type: "voice" }] }))).toBe(true);
      expect(hasErrors(plan({ roles: [{ id: id(99999), name: "x" }] }))).toBe(true);
    });
  });

  describe("structure views for large servers", () => {
    const big = () => {
      const sn = snap();
      for (let i = 0; i < 120; i++) sn.channels.push(channel(1000 + i, `ch-${i}`, ChannelType.GuildText, INFO, i + 1));
      sn.roles[2]!.permissions = toBits(["ViewChannel", "SendMessages", "KickMembers"]).toString();
      sn.channels[1]!.overwrites = [{ id: MOD, type: 0, allow: toBits(["ManageMessages"]).toString(), deny: "0" }];
      return sn;
    };

    it("summarizes large servers unless a section or category is requested", () => {
      const s = serverStructure(big()) as ReturnType<typeof summarize>;
      expect(s.view).toBe("summary");
      expect(s.counts.channels).toBe(122);
      expect(s.categories).toEqual([{ id: INFO, name: "Info", channels: 121 }]);
      expect(Object.keys(serverStructure(big(), { sections: ["roles"] }))).toEqual(["roles"]);
      expect((serverStructure(big(), { category: "Info" }) as { categories: unknown[] }).categories).toHaveLength(1);
    });

    it("compact output plans to no changes, so omitted permissions are never removed", () => {
      const sn = big();
      const compact = serverStructure(sn, { view: "full", compact: true }) as {
        roles: { permissionSummary?: string }[];
      };
      expect(compact.roles.find((r) => r.permissionSummary?.includes("KickMembers"))).toBeTruthy();
      expect(buildPlan(sn, ServerSpecSchema.parse(compact))).toEqual({ guildId: G, steps: [], issues: [] });
    });
  });

  describe("emojis, stickers and AutoMod", () => {
    const rich = () =>
      snap({
        bot: { userId: "2", permissions: admin, topRole: { id: BOT_ROLE, position: 5 } },
        emojis: [{ id: id(600), name: "party", roles: [], animated: false, managed: false }],
        stickers: [{ id: id(610), name: "hello", description: "", tags: "👋" }],
        automod: [
          {
            id: id(620),
            guild_id: G,
            name: "No spam links",
            creator_id: "2",
            event_type: 1,
            trigger_type: 1,
            trigger_metadata: { keyword_filter: ["*discord.gg*"], regex_patterns: [], allow_list: [] },
            actions: [
              { type: 1, metadata: { custom_message: "招待リンクは禁止です" } },
              { type: 2, metadata: { channel_id: GENERAL } },
            ],
            enabled: true,
            exempt_roles: [MOD],
            exempt_channels: [],
          },
        ],
      });

    it("round-trips existing emojis, stickers and rules", () => {
      const sn = rich();
      expect(buildPlan(sn, ServerSpecSchema.parse(exportSpec(sn)))).toEqual({ guildId: G, steps: [], issues: [] });
    });

    it("treats name-based references the same as ids", () => {
      const p = plan(
        {
          automod: [
            {
              name: "No spam links",
              trigger: { type: "keyword", keywords: ["*discord.gg*"] },
              actions: [
                { type: "block", message: "招待リンクは禁止です" },
                { type: "alert", channel: "general" },
              ],
              exemptRoles: ["Mod"],
            },
          ],
        },
        rich(),
      );
      expect(p.steps).toEqual([]);
    });

    it("updates changed rules and refuses to change a rule's trigger type", () => {
      const p = plan(
        {
          automod: [
            {
              name: "No spam links",
              trigger: { type: "keyword", keywords: ["*discord.gg*", "*bit.ly*"] },
              actions: [{ type: "block" }],
            },
          ],
        },
        rich(),
      );
      expect(p.steps[0]).toMatchObject({ op: "update_automod", ruleId: id(620) });
      expect(
        messages(
          plan(
            { automod: [{ name: "No spam links", trigger: { type: "spam" }, actions: [{ type: "block" }] }] },
            rich(),
          ),
        ),
      ).toContain("trigger");
    });

    it("requires an https image to create emojis and stickers, and renames existing ones", () => {
      const m = messages(
        plan({ emojis: [{ name: "wave" }], stickers: [{ name: "bye", emoji: "👋", image: "http://x/y.png" }] }, rich()),
      );
      expect(m).toContain("image");
      expect(m).toContain("https");
      expect(plan({ emojis: [{ id: id(600), name: "tada", roles: ["Mod"] }] }, rich()).steps).toEqual([
        {
          op: "update_emoji",
          emojiId: id(600),
          name: "party",
          body: { name: "tada" },
          roles: [{ kind: "role", id: MOD }],
        },
      ]);
    });
  });

  describe("welcome screen and onboarding", () => {
    const community = () =>
      snap({
        guild: guild({ features: ["COMMUNITY", "WELCOME_SCREEN_ENABLED"] }),
        bot: { userId: "2", permissions: admin, topRole: { id: BOT_ROLE, position: 5 } },
        welcomeScreen: {
          description: "ようこそ",
          welcome_channels: [{ channel_id: RULES, description: "まず読んでね", emoji_id: null, emoji_name: "📜" }],
        },
        onboarding: {
          guild_id: G,
          enabled: true,
          mode: 0,
          default_channel_ids: [GENERAL],
          prompts: [
            {
              id: id(700),
              title: "興味は？",
              type: 0,
              single_select: false,
              required: false,
              in_onboarding: true,
              options: [
                {
                  id: id(701),
                  title: "ゲーム",
                  description: null,
                  emoji: { id: null, name: "🎮" },
                  role_ids: [MEMBER],
                  channel_ids: [],
                },
              ],
            },
          ],
        },
      });

    it("only works on community servers", () => {
      expect(messages(plan({ welcomeScreen: { channels: [] } }))).toContain("コミュニティサーバー");
    });

    it("round-trips, and name references resolve to the same thing", () => {
      const sn = community();
      expect(buildPlan(sn, ServerSpecSchema.parse(exportSpec(sn)))).toEqual({ guildId: G, steps: [], issues: [] });
      const byName = plan(
        {
          welcomeScreen: {
            description: "ようこそ",
            channels: [{ channel: "rules", description: "まず読んでね", emoji: "📜" }],
          },
          onboarding: {
            defaultChannels: ["general"],
            prompts: [{ title: "興味は？", options: [{ title: "ゲーム", emoji: "🎮", roles: ["Member"] }] }],
          },
        },
        sn,
      );
      expect(byName.steps).toEqual([]);
    });

    it("keeps existing prompt IDs and leaves new prompts without one", () => {
      const p = plan(
        {
          onboarding: {
            defaultChannels: ["general"],
            prompts: [
              { title: "興味は？", options: [{ title: "ゲーム", emoji: "🎮", roles: ["Member"] }] },
              { title: "言語は？", singleSelect: true, options: [{ title: "日本語" }, { title: "English" }] },
            ],
          },
        },
        community(),
      );
      const step = p.steps[0]!;
      expect(step.op === "update_onboarding" && step.prompts.map((x) => x.id)).toEqual([id(700), undefined]);
    });
  });

  describe("deletion", () => {
    it("only deletes what is listed and warns about orphaned channels", () => {
      const p = plan({ delete: { channels: ["Info"] } });
      expect(p.steps).toEqual([
        { op: "delete_channel", channelId: INFO, name: "Info", type: ChannelType.GuildCategory },
      ]);
      expect(messages(p)).toContain("カテゴリなし");
    });

    it("rejects deleting something the spec also declares", () => {
      expect(hasErrors(plan({ channels: [{ name: "general" }], delete: { channels: ["general"] } }))).toBe(true);
    });
  });

  it("summarizes long previews but always lists dangerous steps", () => {
    const sn = snap({ bot: { userId: "2", permissions: admin, topRole: { id: BOT_ROLE, position: 5 } } });
    const p = plan(
      { channels: Array.from({ length: 40 }, (_, i) => ({ name: `c${i}` })), delete: { channels: ["general"] } },
      sn,
    );
    const out = formatPlan(p, sn, { compact: true });
    expect(out).toContain("変更 42件（内訳: create_channel 40, reorder_channels 1, delete_channel 1）");
    expect(out).toContain("- #text削除「general」");
    expect(out).toContain("…ほか21件");
    expect(formatPlan(p, sn)).toContain("+ #text作成「c39」");
  });

  it("formats a readable preview", () => {
    const sn = snap();
    const out = formatPlan(
      plan({ roles: [{ name: "Mod" }, { name: "Staff" }, { name: "Member" }], delete: { channels: ["general"] } }, sn),
      sn,
    );
    expect(out).toContain("+ ロール作成「Staff」");
    expect(out).toContain("↕ ロールの並び順を変更（上から）: Staff > Member");
    expect(out).toContain("- #text削除「general」");
  });
});

describe("dashboard structure preview", () => {
  it("shows the old and new names without changing the channel parent", () => {
    const state = snap();
    const change = plan({ categories: [{ id: INFO, name: "Info", channels: [{ id: RULES, name: "policy" }] }] }, state);
    expect(change.steps).toHaveLength(1);
    expect(change.steps[0]).not.toHaveProperty("parent");
    expect(formatPlan(change, state)).toContain("rules → policy");
  });

  it("shows only permissions added and removed from an existing role", () => {
    const state = snap();
    state.roles.find((r) => r.id === MEMBER)!.permissions = toBits(["SendMessages", "ViewChannel"]).toString();
    const change = plan(
      { roles: [{ id: MEMBER, name: "Member", permissions: ["ViewChannel", "ReadMessageHistory"] }] },
      state,
    );
    const display = formatPlan(change, state);
    expect(display).toContain("+ 権限 ReadMessageHistory");
    expect(display).toContain("- 権限 SendMessages");
    expect(display).not.toContain("ViewChannel");
  });
});
