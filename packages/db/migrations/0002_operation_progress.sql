ALTER TABLE "operations" ADD COLUMN "preview" text;--> statement-breakpoint
ALTER TABLE "operations" ADD COLUMN "before" jsonb;--> statement-breakpoint
ALTER TABLE "operations" ADD COLUMN "revert_of" uuid;--> statement-breakpoint
ALTER TABLE "operations" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;