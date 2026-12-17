import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// Snowflakes are text: they exceed Number.MAX_SAFE_INTEGER.

export const guilds = pgTable("guilds", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  installedAt: timestamp("installed_at", { withTimezone: true }).notNull().defaultNow(),
  leftAt: timestamp("left_at", { withTimezone: true }),
});

export const moduleConfigs = pgTable(
  "module_configs",
  {
    guildId: text("guild_id")
      .notNull()
      .references(() => guilds.id, { onDelete: "cascade" }),
    module: text("module").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    config: jsonb("config").notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.guildId, t.module] })],
);

type OperationStatus =
  "planned" | "awaiting_approval" | "applying" | "applied" | "failed" | "declined" | "superseded" | "discarded";

export const operations = pgTable(
  "operations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull(),
    actorUserId: text("actor_user_id"),
    source: text("source").$type<"mcp" | "dashboard" | "slash">().notNull(),
    kind: text("kind").notNull(),
    input: jsonb("input").notNull(),
    plan: jsonb("plan").notNull(),
    preview: text("preview"),
    before: jsonb("before"),
    revertOf: uuid("revert_of"),
    approval: jsonb("approval").$type<{
      channelId: string;
      messageId: string;
      expiresAt: string;
      approverId: string;
    }>(),
    status: text("status").$type<OperationStatus>().notNull().default("planned"),
    result: jsonb("result"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("operations_guild_created_idx").on(t.guildId, t.createdAt)],
);

export const approvalModes = ["readonly", "always", "auto", "off"] as const;
export type ApprovalMode = (typeof approvalModes)[number];

/** userId "local" stands for the self-hosted stdio actor. */
export const approvalSettings = pgTable(
  "approval_settings",
  {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    mode: text("mode").$type<ApprovalMode>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.guildId, t.userId] })],
);

type TicketStatus = "open" | "closed" | "deleted";

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id").notNull(),
    number: integer("number").notNull(),
    typeKey: text("type_key").notNull(),
    mode: text("mode").$type<"channel" | "thread">().notNull(),
    channelId: text("channel_id").notNull(),
    openerId: text("opener_id").notNull(),
    claimedBy: text("claimed_by"),
    status: text("status").$type<TicketStatus>().notNull().default("open"),
    answers: jsonb("answers").$type<{ label: string; value: string }[]>().notNull().default([]),
    controlMessageId: text("control_message_id"),
    staffMessageId: text("staff_message_id"),
    logMessageId: text("log_message_id"),
    priority: text("priority").$type<"low" | "normal" | "high" | "urgent">().notNull().default("normal"),
    firstResponseAt: timestamp("first_response_at", { withTimezone: true }),
    rating: integer("rating"),
    feedback: text("feedback"),
    closeReason: text("close_reason"),
    closedBy: text("closed_by"),
    closeRequest: jsonb("close_request").$type<{ by: string; at: string; deadline: string; messageId: string }>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    deleteAt: timestamp("delete_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("tickets_guild_number_idx").on(t.guildId, t.number),
    uniqueIndex("tickets_channel_idx").on(t.channelId),
    index("tickets_guild_status_idx").on(t.guildId, t.status),
  ],
);

export const deliveries = pgTable(
  "deliveries",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => operations.id),
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    nextAt: timestamp("next_at", { withTimezone: true }).notNull(),
    state: text("state").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("deliveries_due").on(t.state, t.nextAt)],
);

export const posts = pgTable(
  "posts",
  {
    id: text("id").primaryKey(),
    deliveryId: uuid("delivery_id")
      .notNull()
      .references(() => deliveries.id),
    channelId: text("channel_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("posts_delivery").on(t.deliveryId)],
);

export const detections = pgTable(
  "detections",
  {
    id: text("id").primaryKey(),
    guildId: text("guild_id")
      .notNull()
      .references(() => guilds.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    channelId: text("channel_id"),
    rule: text("rule").notNull(),
    outcome: text("outcome").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("detections_history").on(t.guildId, t.createdAt)],
);

export const lockdowns = pgTable("lockdowns", {
  channelId: text("channel_id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  original: jsonb("original").$type<{ allow: string; deny: string } | null>(),
});

export const activity = pgTable(
  "activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guildId: text("guild_id")
      .notNull()
      .references(() => guilds.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    event: text("event").notNull(),
    userId: text("user_id"),
    actorId: text("actor_id"),
    channelId: text("channel_id"),
    detail: text("detail").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("activity_time").on(t.guildId, t.createdAt),
    index("activity_expiry").on(t.expiresAt),
    index("activity_member").on(t.guildId, t.userId, t.createdAt),
  ],
);

export const cases = pgTable(
  "member_cases",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => operations.id),
    guildId: text("guild_id")
      .notNull()
      .references(() => guilds.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    actorId: text("actor_id").notNull(),
    kind: text("kind").notNull(),
    reason: text("reason").notNull(),
    points: integer("points").notNull(),
    outcome: text("outcome").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedBy: text("revoked_by"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("cases_member").on(t.guildId, t.userId, t.createdAt)],
);

export const admissions = pgTable(
  "admissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guild: text("guild")
      .notNull()
      .references(() => guilds.id, { onDelete: "cascade" }),
    user: text("user_id").notNull(),
    joined: timestamp("joined", { withTimezone: true }).notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
    mode: text("mode").notNull(),
    status: text("status").notNull().default("pending"),
    reviewer: text("reviewer"),
    verifiedRole: text("verified_role").notNull(),
    pendingRole: text("pending_role"),
    onExpiry: text("on_expiry").notNull(),
    updated: timestamp("updated", { withTimezone: true }).notNull().defaultNow(),
    raidUntil: timestamp("raid_until", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("admission_join").on(t.guild, t.user, t.joined),
    index("admission_queue").on(t.guild, t.status, t.joined),
    index("admission_expiry").on(t.expires),
  ],
);
export const dailyMembers = pgTable(
  "daily_members",
  {
    guild: text("guild")
      .notNull()
      .references(() => guilds.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    size: integer("size").notNull(),
    joins: integer("joins").notNull().default(0),
    leaves: integer("leaves").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.guild, t.day] })],
);

/** Counts only: no member and no content. */
export const hourlyActivity = pgTable(
  "hourly_activity",
  {
    guild: text("guild")
      .notNull()
      .references(() => guilds.id, { onDelete: "cascade" }),
    hour: timestamp("hour", { withTimezone: true }).notNull(),
    channel: text("channel").notNull(),
    messages: integer("messages").notNull().default(0),
    voiceMinutes: integer("voice_minutes").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.guild, t.hour, t.channel] }), index("hourly_activity_hour").on(t.hour)],
);

const serverId = () =>
  text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" });
export const backups = pgTable(
  "backups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guild: serverId(),
    slot: text("slot").notNull(),
    spec: jsonb("spec").notNull(),
    created: timestamp("created", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("backup_slot").on(t.guild, t.slot), index("backup_time").on(t.guild, t.created)],
);
export const executions = pgTable(
  "executions",
  {
    guild: serverId(),
    key: text("key").notNull(),
    label: text("label").notNull(),
    status: text("status").notNull(),
    created: timestamp("created", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.guild, t.key] }), index("execution_time").on(t.guild, t.created)],
);
export const voiceRooms = pgTable(
  "voice_rooms",
  {
    guild: serverId(),
    channel: text("channel").primaryKey(),
    owner: text("owner").notNull(),
    locked: boolean("locked").notNull().default(false),
    hidden: boolean("hidden").notNull().default(false),
    lobby: text("lobby"),
  },
  (t) => [uniqueIndex("vc_owner").on(t.guild, t.owner)],
);
export const guildCommands = pgTable(
  "guild_commands",
  {
    guild: serverId(),
    name: text("name").notNull(),
    id: text("id").notNull(),
    signature: text("signature").notNull(),
  },
  (t) => [primaryKey({ columns: [t.guild, t.name] })],
);

export const giveaways = pgTable(
  "giveaways",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guild: serverId(),
    channel: text("channel").notNull(),
    message: text("message"),
    prize: text("prize").notNull(),
    description: text("description"),
    winners: integer("winners").notNull(),
    role: text("role"),
    memberDays: integer("member_days").notNull().default(0),
    lang: text("lang").notNull(),
    color: text("color").notNull(),
    /** drawn = the winners are fixed but not announced yet */
    status: text("status").$type<"open" | "drawn" | "ended">().notNull().default("open"),
    picked: jsonb("picked").$type<{ id: string; name: string }[]>().notNull().default([]),
    created: timestamp("created", { withTimezone: true }).notNull().defaultNow(),
    ends: timestamp("ends", { withTimezone: true }).notNull(),
    ended: timestamp("ended", { withTimezone: true }),
  },
  (t) => [index("giveaway_due").on(t.status, t.ends), index("giveaway_list").on(t.guild, t.created)],
);
export const giveawayEntries = pgTable(
  "giveaway_entries",
  {
    giveaway: uuid("giveaway")
      .notNull()
      .references(() => giveaways.id, { onDelete: "cascade" }),
    user: text("user_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.giveaway, t.user] })],
);
export const polls = pgTable(
  "polls",
  {
    message: text("message").primaryKey(),
    guild: serverId(),
    channel: text("channel").notNull(),
    created: timestamp("created", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("poll_list").on(t.guild, t.created)],
);
export const memberLevels = pgTable(
  "member_levels",
  {
    guild: serverId(),
    user: text("user_id").notNull(),
    name: text("name").notNull(),
    xp: integer("xp").notNull(),
    left: timestamp("left", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.guild, t.user] }), index("level_rank").on(t.guild, t.xp)],
);

export const heartbeats = pgTable("heartbeats", {
  service: text("service").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export const userLanguages = pgTable("user_languages", {
  userId: text("user_id").primaryKey(),
  lang: text("lang").notNull(),
});
