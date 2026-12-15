CREATE TABLE "admissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guild" text NOT NULL,
	"user_id" text NOT NULL,
	"joined" timestamp with time zone NOT NULL,
	"expires" timestamp with time zone NOT NULL,
	"mode" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"reviewer" text,
	"verified_role" text NOT NULL,
	"pending_role" text,
	"on_expiry" text NOT NULL,
	"updated" timestamp with time zone DEFAULT now() NOT NULL,
	"raid_until" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "daily_members" (
	"guild" text NOT NULL,
	"day" text NOT NULL,
	"size" integer NOT NULL,
	"joins" integer DEFAULT 0 NOT NULL,
	"leaves" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "daily_members_guild_day_pk" PRIMARY KEY("guild","day")
);
--> statement-breakpoint
ALTER TABLE "admissions" ADD CONSTRAINT "admissions_guild_guilds_id_fk" FOREIGN KEY ("guild") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_members" ADD CONSTRAINT "daily_members_guild_guilds_id_fk" FOREIGN KEY ("guild") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "admission_join" ON "admissions" USING btree ("guild","user_id","joined");--> statement-breakpoint
CREATE INDEX "admission_queue" ON "admissions" USING btree ("guild","status","joined");--> statement-breakpoint
CREATE INDEX "admission_expiry" ON "admissions" USING btree ("expires");