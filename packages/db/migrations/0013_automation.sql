CREATE TABLE "backups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guild_id" text NOT NULL,
	"slot" text NOT NULL,
	"spec" jsonb NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "executions" (
	"guild_id" text NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"status" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "executions_guild_id_key_pk" PRIMARY KEY("guild_id","key")
);
--> statement-breakpoint
CREATE TABLE "guild_commands" (
	"guild_id" text NOT NULL,
	"name" text NOT NULL,
	"id" text NOT NULL,
	"signature" text NOT NULL,
	CONSTRAINT "guild_commands_guild_id_name_pk" PRIMARY KEY("guild_id","name")
);
--> statement-breakpoint
CREATE TABLE "voice_rooms" (
	"guild_id" text NOT NULL,
	"channel" text PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"locked" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "backups" ADD CONSTRAINT "backups_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "executions" ADD CONSTRAINT "executions_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guild_commands" ADD CONSTRAINT "guild_commands_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_rooms" ADD CONSTRAINT "voice_rooms_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "backup_slot" ON "backups" USING btree ("guild_id","slot");--> statement-breakpoint
CREATE INDEX "backup_time" ON "backups" USING btree ("guild_id","created");--> statement-breakpoint
CREATE INDEX "execution_time" ON "executions" USING btree ("guild_id","created");--> statement-breakpoint
CREATE UNIQUE INDEX "vc_owner" ON "voice_rooms" USING btree ("guild_id","owner");