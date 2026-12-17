CREATE TABLE "giveaway_entries" (
	"giveaway" uuid NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "giveaway_entries_giveaway_user_id_pk" PRIMARY KEY("giveaway","user_id")
);
--> statement-breakpoint
CREATE TABLE "giveaways" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guild_id" text NOT NULL,
	"channel" text NOT NULL,
	"message" text,
	"prize" text NOT NULL,
	"description" text,
	"winners" integer NOT NULL,
	"role" text,
	"member_days" integer DEFAULT 0 NOT NULL,
	"lang" text NOT NULL,
	"color" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"picked" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"ends" timestamp with time zone NOT NULL,
	"ended" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "member_levels" (
	"guild_id" text NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"xp" integer NOT NULL,
	"left" timestamp with time zone,
	CONSTRAINT "member_levels_guild_id_user_id_pk" PRIMARY KEY("guild_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "polls" (
	"message" text PRIMARY KEY NOT NULL,
	"guild_id" text NOT NULL,
	"channel" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "giveaway_entries" ADD CONSTRAINT "giveaway_entries_giveaway_giveaways_id_fk" FOREIGN KEY ("giveaway") REFERENCES "public"."giveaways"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "giveaways" ADD CONSTRAINT "giveaways_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_levels" ADD CONSTRAINT "member_levels_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "polls" ADD CONSTRAINT "polls_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "giveaway_due" ON "giveaways" USING btree ("status","ends");--> statement-breakpoint
CREATE INDEX "giveaway_list" ON "giveaways" USING btree ("guild_id","created");--> statement-breakpoint
CREATE INDEX "level_rank" ON "member_levels" USING btree ("guild_id","xp");--> statement-breakpoint
CREATE INDEX "poll_list" ON "polls" USING btree ("guild_id","created");