ALTER TABLE "lap_times" ADD COLUMN "lap_number" smallint;--> statement-breakpoint
ALTER TABLE "lap_times" ADD COLUMN "tyre_compound" text;--> statement-breakpoint
CREATE UNIQUE INDEX "lap_times_imported_unique" ON "lap_times" USING btree ("user_id","layout_id","car_version_id","session_type","lap_number","lap_time_ms") WHERE "lap_times"."lap_number" is not null;