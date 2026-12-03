ALTER TABLE "track_layouts" ADD COLUMN "sector1_end_m" integer;--> statement-breakpoint
ALTER TABLE "track_layouts" ADD COLUMN "sector2_end_m" integer;--> statement-breakpoint
ALTER TABLE "track_layouts" ADD COLUMN "sectors_verified" boolean DEFAULT false NOT NULL;