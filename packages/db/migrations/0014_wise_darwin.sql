CREATE TABLE "heartbeats" (
	"service" text PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
