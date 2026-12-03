CREATE TYPE "public"."car_series" AS ENUM('wec', 'elms');--> statement-breakpoint
CREATE TABLE "car_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"car_id" integer NOT NULL,
	"series" "car_series" NOT NULL,
	"year" smallint NOT NULL,
	"model" text,
	"dlc_pack" text
);
--> statement-breakpoint
DROP INDEX "corner_refs_corner_car_idx";--> statement-breakpoint
DROP INDEX "lap_times_layout_car_time_idx";--> statement-breakpoint
DROP INDEX "setups_car_layout_idx";--> statement-breakpoint
ALTER TABLE "corner_refs" ADD COLUMN "car_version_id" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "lap_times" ADD COLUMN "car_version_id" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "setups" ADD COLUMN "car_version_id" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "car_versions" ADD CONSTRAINT "car_versions_car_id_cars_id_fk" FOREIGN KEY ("car_id") REFERENCES "public"."cars"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "car_versions_car_season_unique" ON "car_versions" USING btree ("car_id","series","year");--> statement-breakpoint
ALTER TABLE "corner_refs" ADD CONSTRAINT "corner_refs_car_version_id_car_versions_id_fk" FOREIGN KEY ("car_version_id") REFERENCES "public"."car_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lap_times" ADD CONSTRAINT "lap_times_car_version_id_car_versions_id_fk" FOREIGN KEY ("car_version_id") REFERENCES "public"."car_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "setups" ADD CONSTRAINT "setups_car_version_id_car_versions_id_fk" FOREIGN KEY ("car_version_id") REFERENCES "public"."car_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "corner_refs_corner_car_version_idx" ON "corner_refs" USING btree ("corner_id","car_version_id");--> statement-breakpoint
CREATE INDEX "lap_times_layout_car_version_time_idx" ON "lap_times" USING btree ("layout_id","car_version_id","lap_time_ms");--> statement-breakpoint
CREATE INDEX "setups_car_version_layout_idx" ON "setups" USING btree ("car_version_id","layout_id");--> statement-breakpoint
ALTER TABLE "cars" DROP COLUMN "dlc_pack";