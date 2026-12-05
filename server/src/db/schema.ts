import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const carClass = pgEnum("car_class", ["hypercar", "lmp2", "lmp3", "lmgt3", "lmgte"]);
// Campionati di LMU: la stessa auto ha BoP e setup diversi tra WEC ed ELMS dello stesso anno
export const carSeries = pgEnum("car_series", ["wec", "elms"]);
export const setupKind = pgEnum("setup_kind", ["qualifying", "race", "safe"]);
export const trackCondition = pgEnum("track_condition", ["dry", "damp", "wet"]);
export const sessionType = pgEnum("session_type", ["practice", "qualifying", "race", "hotlap"]);
export const cornerDirection = pgEnum("corner_direction", ["left", "right"]);
// Serve a pesare l'affidabilità del dato quando arriverà l'import dalla telemetria
export const dataSource = pgEnum("data_source", ["manual", "telemetry", "import"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// ---------- Account (auth fatta in casa: password hashate, sessioni con token hashato)

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    // Nome con cui l'utente corre in LMU: è così che i suoi giri si riconoscono nei file dei risultati.
    // Unico, altrimenti due account si prenderebbero gli stessi giri
    lmuDriverName: text("lmu_driver_name"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("users_email_lower_unique").on(sql`lower(${t.email})`),
    uniqueIndex("users_lmu_driver_name_lower_unique").on(sql`lower(${t.lmuDriverName})`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    // Identificativo stabile della sessione: il token invece cambia a ogni rotazione
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Hash del token attuale: quello in chiaro esiste solo nel cookie, un dump del DB non basta a rubare sessioni
    tokenHash: text("token_hash").notNull().unique(),
    tokenRotatedAt: timestamp("token_rotated_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    // "Ricordami": cookie che sopravvive alla chiusura del browser e scadenza più lunga
    persistent: boolean("persistent").notNull().default(false),
    // Da dove è stato fatto l'accesso; host = nome del PC su cui gira il server
    ip: text("ip"),
    userAgent: text("user_agent"),
    host: text("host"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// Token già sostituiti dalla rotazione. Se uno torna dopo il periodo di tolleranza qualcuno ha una copia
// del cookie: la sessione viene chiusa per tutti, anche per chi l'ha rubata
export const retiredSessionTokens = pgTable("retired_session_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  retiredAt: timestamp("retired_at", { withTimezone: true }).notNull().defaultNow(),
});

export const authEventType = pgEnum("auth_event_type", [
  "register",
  "login",
  "login_failed",
  "logout",
  "session_revoked",
  "token_reuse",
]);

// Registro di ogni evento di accesso, conservato per sempre (scelta dell'utente)
export const authEvents = pgTable(
  "auth_events",
  {
    id: serial("id").primaryKey(),
    // null = tentativo di accesso con un'email che non ha un account
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    // Senza vincolo: la sessione sparisce all'uscita, l'evento resta
    sessionId: text("session_id"),
    type: authEventType("type").notNull(),
    // Solo per gli accessi falliti: l'email che è stata provata
    email: text("email"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    host: text("host"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("auth_events_user_created_idx").on(t.userId, t.createdAt)],
);

// ---------- Catalogo (circuiti, layout, curve, auto)

export const tracks = pgTable("tracks", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  // ISO 3166-1 alpha-2, così il nome del paese lo traduce il browser (Intl.DisplayNames)
  country: text("country").notNull(),
  // null = gioco base o contenuto gratuito
  dlcPack: text("dlc_pack"),
});

export const trackLayouts = pgTable(
  "track_layouts",
  {
    id: serial("id").primaryKey(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    lengthM: integer("length_m"),
    // Fine S1 e S2 in metri dal traguardo, come corners.distanceM
    sector1EndM: integer("sector1_end_m"),
    sector2EndM: integer("sector2_end_m"),
    // false = segnaposto (terzi della lunghezza): la UI li segnala come indicativi
    sectorsVerified: boolean("sectors_verified").notNull().default(false),
    isDefault: boolean("is_default").notNull().default(false),
  },
  (t) => [uniqueIndex("track_layouts_track_slug_unique").on(t.trackId, t.slug)],
);

export const corners = pgTable(
  "corners",
  {
    id: serial("id").primaryKey(),
    layoutId: integer("layout_id")
      .notNull()
      .references(() => trackLayouts.id, { onDelete: "cascade" }),
    number: smallint("number").notNull(),
    name: text("name"),
    direction: cornerDirection("direction"),
    // Metri dal traguardo: è la chiave per agganciare i giri di telemetria alle curve
    distanceM: integer("distance_m"),
    notes: text("notes"),
  },
  (t) => [uniqueIndex("corners_layout_number_unique").on(t.layoutId, t.number)],
);

// Il modello; quello che si guida è una sua versione di stagione (car_versions)
export const cars = pgTable("cars", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  manufacturer: text("manufacturer").notNull(),
  model: text("model").notNull(),
  class: carClass("class").notNull(),
});

// Una per stagione (campionato + anno), come nel gioco: BoP, aerodinamica e setup cambiano da un anno all'altro
export const carVersions = pgTable(
  "car_versions",
  {
    id: serial("id").primaryKey(),
    carId: integer("car_id")
      .notNull()
      .references(() => cars.id, { onDelete: "cascade" }),
    series: carSeries("series").notNull(),
    year: smallint("year").notNull(),
    // Solo se in quella stagione il gioco la chiama diversamente (es. Toyota TR010 nel 2026)
    model: text("model"),
    dlcPack: text("dlc_pack"),
  },
  (t) => [uniqueIndex("car_versions_car_season_unique").on(t.carId, t.series, t.year)],
);

// ---------- Dati di guida. userId null = dato di riferimento curato; altrimenti appartiene all'utente

export const cornerRefs = pgTable(
  "corner_refs",
  {
    id: serial("id").primaryKey(),
    cornerId: integer("corner_id")
      .notNull()
      .references(() => corners.id, { onDelete: "cascade" }),
    carVersionId: integer("car_version_id")
      .notNull()
      .references(() => carVersions.id),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    condition: trackCondition("condition").notNull().default("dry"),
    // Riferimento visivo in pista (es. "cartello 150"): in macchina serve più dei metri
    brakeMarker: text("brake_marker"),
    // Tutte le distanze sono metri dal traguardo, come corners.distanceM
    brakePointM: integer("brake_point_m"),
    brakePressurePct: smallint("brake_pressure_pct"),
    entryGear: smallint("entry_gear"),
    minGear: smallint("min_gear"),
    exitGear: smallint("exit_gear"),
    minSpeedKph: real("min_speed_kph"),
    throttleOnM: integer("throttle_on_m"),
    fullThrottleM: integer("full_throttle_m"),
    source: dataSource("source").notNull().default("manual"),
    gameVersion: text("game_version"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    index("corner_refs_corner_car_version_idx").on(t.cornerId, t.carVersionId),
    index("corner_refs_user_idx").on(t.userId),
    check(
      "corner_refs_gears_check",
      sql`${t.entryGear} between 1 and 8 and ${t.minGear} between 1 and 8 and ${t.exitGear} between 1 and 8`,
    ),
    check("corner_refs_brake_pressure_check", sql`${t.brakePressurePct} between 0 and 100`),
  ],
);

// Sezioni e chiavi come nel file .svm di LMU (formato ini): i parametri cambiano da auto ad auto,
// quindi niente colonne fisse
export type SetupParams = Record<string, Record<string, string | number>>;

export const setups = pgTable(
  "setups",
  {
    id: serial("id").primaryKey(),
    carVersionId: integer("car_version_id")
      .notNull()
      .references(() => carVersions.id),
    layoutId: integer("layout_id")
      .notNull()
      .references(() => trackLayouts.id),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: setupKind("kind").notNull().default("race"),
    condition: trackCondition("condition").notNull().default("dry"),
    isPublic: boolean("is_public").notNull().default(false),
    params: jsonb("params").$type<SetupParams>().notNull().default({}),
    // File originale, per poterlo riesportare identico nel gioco
    svmRaw: text("svm_raw"),
    source: dataSource("source").notNull().default("manual"),
    gameVersion: text("game_version"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    index("setups_car_version_layout_idx").on(t.carVersionId, t.layoutId),
    index("setups_user_idx").on(t.userId),
  ],
);

export const lapTimes = pgTable(
  "lap_times",
  {
    id: serial("id").primaryKey(),
    carVersionId: integer("car_version_id")
      .notNull()
      .references(() => carVersions.id),
    layoutId: integer("layout_id")
      .notNull()
      .references(() => trackLayouts.id),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    setupId: integer("setup_id").references(() => setups.id, { onDelete: "set null" }),
    lapTimeMs: integer("lap_time_ms").notNull(),
    sector1Ms: integer("sector1_ms"),
    sector2Ms: integer("sector2_ms"),
    sector3Ms: integer("sector3_ms"),
    topSpeedKph: real("top_speed_kph"),
    sessionType: sessionType("session_type").notNull().default("hotlap"),
    condition: trackCondition("condition").notNull().default("dry"),
    // Numero del giro nella sessione: c'è solo per i giri importati dai risultati di LMU
    lapNumber: smallint("lap_number"),
    // Mescola come la scrive il gioco ("Medium"); "anteriore/posteriore" se diverse
    tyreCompound: text("tyre_compound"),
    source: dataSource("source").notNull().default("manual"),
    gameVersion: text("game_version"),
    notes: text("notes"),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("lap_times_layout_car_version_time_idx").on(t.layoutId, t.carVersionId, t.lapTimeMs),
    index("lap_times_user_idx").on(t.userId),
    check("lap_times_positive_check", sql`${t.lapTimeMs} > 0`),
    // Identifica un giro importato senza usare l'orario della sessione, che dipende dall'orologio di ogni PC:
    // la stessa gara online letta dal PC di due amici dà lo stesso giro, non due
    uniqueIndex("lap_times_imported_unique")
      .on(t.userId, t.layoutId, t.carVersionId, t.sessionType, t.lapNumber, t.lapTimeMs)
      .where(sql`${t.lapNumber} is not null`),
  ],
);

// ---------- Relazioni (per le query annidate di Drizzle)

export const tracksRelations = relations(tracks, ({ many }) => ({
  layouts: many(trackLayouts),
}));

export const trackLayoutsRelations = relations(trackLayouts, ({ one, many }) => ({
  track: one(tracks, { fields: [trackLayouts.trackId], references: [tracks.id] }),
  corners: many(corners),
}));

export const cornersRelations = relations(corners, ({ one }) => ({
  layout: one(trackLayouts, { fields: [corners.layoutId], references: [trackLayouts.id] }),
}));

export const carsRelations = relations(cars, ({ many }) => ({
  versions: many(carVersions),
}));

export const carVersionsRelations = relations(carVersions, ({ one }) => ({
  car: one(cars, { fields: [carVersions.carId], references: [cars.id] }),
}));
