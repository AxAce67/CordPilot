import { boolean, index, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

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
    guildId: text("guild_id").notNull().references(() => guilds.id, { onDelete: "cascade" }),
    module: text("module").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    config: jsonb("config").notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.guildId, t.module] })],
);

export type OperationStatus = "planned" | "awaiting_approval" | "applying" | "applied" | "failed" | "declined" | "superseded";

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
    approval: jsonb("approval").$type<{ channelId: string; messageId: string; expiresAt: string; approverId: string }>(),
    status: text("status").$type<OperationStatus>().notNull().default("planned"),
    result: jsonb("result"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("operations_guild_created_idx").on(t.guildId, t.createdAt)],
);

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const discordTokens = pgTable("discord_tokens", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const oauthClients = pgTable("oauth_clients", {
  id: text("id").primaryKey(),
  name: text("name"),
  redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const oauthAuthorizations = pgTable("oauth_authorizations", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull().references(() => oauthClients.id, { onDelete: "cascade" }),
  redirectUri: text("redirect_uri").notNull(),
  codeChallenge: text("code_challenge").notNull(),
  clientState: text("client_state"),
  resource: text("resource"),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const oauthTokens = pgTable(
  "oauth_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    kind: text("kind").$type<"access" | "refresh">().notNull(),
    clientId: text("client_id").notNull().references(() => oauthClients.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("oauth_tokens_user_idx").on(t.userId)],
);

export type ApprovalMode = "always" | "auto" | "off";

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
