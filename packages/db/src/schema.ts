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

export type OperationStatus = "planned" | "applied" | "failed" | "superseded";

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
    status: text("status").$type<OperationStatus>().notNull().default("planned"),
    result: jsonb("result"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
  },
  (t) => [index("operations_guild_created_idx").on(t.guildId, t.createdAt)],
);
