CREATE TYPE "public"."car_class" AS ENUM('hypercar', 'lmp2', 'lmp3', 'lmgt3', 'lmgte');--> statement-breakpoint
CREATE TYPE "public"."corner_direction" AS ENUM('left', 'right');--> statement-breakpoint
CREATE TYPE "public"."data_source" AS ENUM('manual', 'telemetry', 'import');--> statement-breakpoint
CREATE TYPE "public"."session_type" AS ENUM('practice', 'qualifying', 'race', 'hotlap');--> statement-breakpoint
CREATE TYPE "public"."setup_kind" AS ENUM('qualifying', 'race', 'safe');--> statement-breakpoint
CREATE TYPE "public"."track_condition" AS ENUM('dry', 'damp', 'wet');--> statement-breakpoint
CREATE TABLE "cars" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"manufacturer" text NOT NULL,
	"model" text NOT NULL,
	"class" "car_class" NOT NULL,
	"dlc_pack" text,
	CONSTRAINT "cars_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "corner_refs" (
	"id" serial PRIMARY KEY NOT NULL,
	"corner_id" integer NOT NULL,
	"car_id" integer NOT NULL,
	"user_id" uuid,
	"condition" "track_condition" DEFAULT 'dry' NOT NULL,
	"brake_marker" text,
	"brake_point_m" integer,
	"brake_pressure_pct" smallint,
	"entry_gear" smallint,
	"min_gear" smallint,
	"exit_gear" smallint,
	"min_speed_kph" real,
	"throttle_on_m" integer,
	"full_throttle_m" integer,
	"source" "data_source" DEFAULT 'manual' NOT NULL,
	"game_version" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "corner_refs_gears_check" CHECK ("corner_refs"."entry_gear" between 1 and 8 and "corner_refs"."min_gear" between 1 and 8 and "corner_refs"."exit_gear" between 1 and 8),
	CONSTRAINT "corner_refs_brake_pressure_check" CHECK ("corner_refs"."brake_pressure_pct" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "corners" (
	"id" serial PRIMARY KEY NOT NULL,
	"layout_id" integer NOT NULL,
	"number" smallint NOT NULL,
	"name" text,
	"direction" "corner_direction",
	"distance_m" integer,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "lap_times" (
	"id" serial PRIMARY KEY NOT NULL,
	"car_id" integer NOT NULL,
	"layout_id" integer NOT NULL,
	"user_id" uuid,
	"setup_id" integer,
	"lap_time_ms" integer NOT NULL,
	"sector1_ms" integer,
	"sector2_ms" integer,
	"sector3_ms" integer,
	"top_speed_kph" real,
	"session_type" "session_type" DEFAULT 'hotlap' NOT NULL,
	"condition" "track_condition" DEFAULT 'dry' NOT NULL,
	"source" "data_source" DEFAULT 'manual' NOT NULL,
	"game_version" text,
	"notes" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lap_times_positive_check" CHECK ("lap_times"."lap_time_ms" > 0)
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "setups" (
	"id" serial PRIMARY KEY NOT NULL,
	"car_id" integer NOT NULL,
	"layout_id" integer NOT NULL,
	"user_id" uuid,
	"name" text NOT NULL,
	"kind" "setup_kind" DEFAULT 'race' NOT NULL,
	"condition" "track_condition" DEFAULT 'dry' NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"params" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"svm_raw" text,
	"source" "data_source" DEFAULT 'manual' NOT NULL,
	"game_version" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "track_layouts" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_id" integer NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"length_m" integer,
	"is_default" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracks" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"country" text NOT NULL,
	"dlc_pack" text,
	CONSTRAINT "tracks_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"display_name" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "corner_refs" ADD CONSTRAINT "corner_refs_corner_id_corners_id_fk" FOREIGN KEY ("corner_id") REFERENCES "public"."corners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "corner_refs" ADD CONSTRAINT "corner_refs_car_id_cars_id_fk" FOREIGN KEY ("car_id") REFERENCES "public"."cars"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "corner_refs" ADD CONSTRAINT "corner_refs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "corners" ADD CONSTRAINT "corners_layout_id_track_layouts_id_fk" FOREIGN KEY ("layout_id") REFERENCES "public"."track_layouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lap_times" ADD CONSTRAINT "lap_times_car_id_cars_id_fk" FOREIGN KEY ("car_id") REFERENCES "public"."cars"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lap_times" ADD CONSTRAINT "lap_times_layout_id_track_layouts_id_fk" FOREIGN KEY ("layout_id") REFERENCES "public"."track_layouts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lap_times" ADD CONSTRAINT "lap_times_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lap_times" ADD CONSTRAINT "lap_times_setup_id_setups_id_fk" FOREIGN KEY ("setup_id") REFERENCES "public"."setups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "setups" ADD CONSTRAINT "setups_car_id_cars_id_fk" FOREIGN KEY ("car_id") REFERENCES "public"."cars"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "setups" ADD CONSTRAINT "setups_layout_id_track_layouts_id_fk" FOREIGN KEY ("layout_id") REFERENCES "public"."track_layouts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "setups" ADD CONSTRAINT "setups_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "track_layouts" ADD CONSTRAINT "track_layouts_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "corner_refs_corner_car_idx" ON "corner_refs" USING btree ("corner_id","car_id");--> statement-breakpoint
CREATE INDEX "corner_refs_user_idx" ON "corner_refs" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "corners_layout_number_unique" ON "corners" USING btree ("layout_id","number");--> statement-breakpoint
CREATE INDEX "lap_times_layout_car_time_idx" ON "lap_times" USING btree ("layout_id","car_id","lap_time_ms");--> statement-breakpoint
CREATE INDEX "lap_times_user_idx" ON "lap_times" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "setups_car_layout_idx" ON "setups" USING btree ("car_id","layout_id");--> statement-breakpoint
CREATE INDEX "setups_user_idx" ON "setups" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "track_layouts_track_slug_unique" ON "track_layouts" USING btree ("track_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_unique" ON "users" USING btree (lower("email"));