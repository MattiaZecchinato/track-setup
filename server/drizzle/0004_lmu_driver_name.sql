ALTER TABLE "users" ADD COLUMN "lmu_driver_name" text;--> statement-breakpoint
CREATE UNIQUE INDEX "users_lmu_driver_name_lower_unique" ON "users" USING btree (lower("lmu_driver_name"));