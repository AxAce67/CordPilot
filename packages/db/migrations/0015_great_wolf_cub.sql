CREATE TABLE "hourly_activity" (
	"guild" text NOT NULL,
	"hour" timestamp with time zone NOT NULL,
	"channel" text NOT NULL,
	"messages" integer DEFAULT 0 NOT NULL,
	"voice_minutes" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "hourly_activity_guild_hour_channel_pk" PRIMARY KEY("guild","hour","channel")
);
--> statement-breakpoint
ALTER TABLE "voice_rooms" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "voice_rooms" ADD COLUMN "lobby" text;--> statement-breakpoint
ALTER TABLE "hourly_activity" ADD CONSTRAINT "hourly_activity_guild_guilds_id_fk" FOREIGN KEY ("guild") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hourly_activity_hour" ON "hourly_activity" USING btree ("hour");--> statement-breakpoint
UPDATE "module_configs" SET "config" = ("config" - 'voice') || jsonb_build_object('lobbies', CASE WHEN "config"->'voice'->>'lobby' <> '' THEN jsonb_build_array("config"->'voice') ELSE '[]'::jsonb END) WHERE "module" = 'automation' AND "config" ? 'voice';
