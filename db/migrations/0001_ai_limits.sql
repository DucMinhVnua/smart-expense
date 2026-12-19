CREATE TABLE "ai_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"hits" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX "ai_limits_window" ON "ai_limits" USING btree ("window_start");