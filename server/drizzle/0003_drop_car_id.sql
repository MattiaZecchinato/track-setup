ALTER TABLE "corner_refs" DROP CONSTRAINT "corner_refs_car_id_cars_id_fk";
--> statement-breakpoint
ALTER TABLE "lap_times" DROP CONSTRAINT "lap_times_car_id_cars_id_fk";
--> statement-breakpoint
ALTER TABLE "setups" DROP CONSTRAINT "setups_car_id_cars_id_fk";
--> statement-breakpoint
ALTER TABLE "corner_refs" DROP COLUMN "car_id";--> statement-breakpoint
ALTER TABLE "lap_times" DROP COLUMN "car_id";--> statement-breakpoint
ALTER TABLE "setups" DROP COLUMN "car_id";