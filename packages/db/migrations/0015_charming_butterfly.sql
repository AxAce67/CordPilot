CREATE TABLE "hourly_activity" (
	"guild" text NOT NULL,
	"hour" timestamp with time zone NOT NULL,
	"channel" text NOT NULL,
	"messages" integer DEFAULT 0 NOT NULL,
	"voice_minutes" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "hourly_activity_guild_hour_channel_pk" PRIMARY KEY("guild","hour","channel")
);
--> statement-breakpoint
CREATE TABLE "user_languages" (
	"user_id" text PRIMARY KEY NOT NULL,
	"lang" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "voice_rooms" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "voice_rooms" ADD COLUMN "lobby" text;--> statement-breakpoint
ALTER TABLE "hourly_activity" ADD CONSTRAINT "hourly_activity_guild_guilds_id_fk" FOREIGN KEY ("guild") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hourly_activity_hour" ON "hourly_activity" USING btree ("hour");--> statement-breakpoint
UPDATE "module_configs" SET "config" = ("config" - 'voice') || jsonb_build_object('lobbies', CASE WHEN "config"->'voice'->>'lobby' <> '' THEN jsonb_build_array("config"->'voice') ELSE '[]'::jsonb END) WHERE "module" = 'automation' AND "config" ? 'voice';--> statement-breakpoint
-- Everyone got Japanese until now, so people who already signed in keep it. The table belongs to better-auth and may not exist yet.
DO $$ BEGIN
  IF to_regclass('public.account') IS NOT NULL THEN
    EXECUTE 'INSERT INTO "user_languages" ("user_id", "lang") SELECT DISTINCT "accountId", ''ja'' FROM "account" WHERE "providerId" = ''discord'' ON CONFLICT DO NOTHING';
  END IF;
END $$;
--> statement-breakpoint
-- Previews are stored as text. Rewrite the old Japanese markers to the ones the dashboard reads now.
UPDATE "operations" SET "preview" = replace(replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace("preview",
  '^サーバー: ', '# '),
  '^((危険な)?変更 \d+件.*|その他 \d+件.*)$', '# \1', 'gn'),
  '^(# .*):$', '\1', 'gn'),
  '^([+-] 権限 )', '      \1', 'gn'),
  '[エラー] ', '[x] '), '[注意] ', '[!] ') WHERE "preview" LIKE 'サーバー: %';
