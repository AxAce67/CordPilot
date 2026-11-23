CREATE TABLE "approval_settings" (
	"guild_id" text NOT NULL,
	"user_id" text NOT NULL,
	"mode" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_settings_guild_id_user_id_pk" PRIMARY KEY("guild_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "operations" ADD COLUMN "approval" jsonb;