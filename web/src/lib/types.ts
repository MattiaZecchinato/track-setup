// Specchio delle risposte di /api (vedi server/src/db/schema.ts)

export type CarClass = "hypercar" | "lmp2" | "lmp3" | "lmgt3" | "lmgte";
export type TrackCondition = "dry" | "damp" | "wet";
export type SetupKind = "qualifying" | "race" | "safe";
export type SessionType = "practice" | "qualifying" | "race" | "hotlap";

export type Layout = {
  id: number;
  trackId: number;
  slug: string;
  name: string;
  lengthM: number | null;
  sector1EndM: number | null;
  sector2EndM: number | null;
  sectorsVerified: boolean;
  isDefault: boolean;
};

// web/public/tracks/{slug}.json, generato da npm run tracks:images
export type TrackModel = {
  attribution: string;
  // Cornice dell'SVG in metri: la vista dall'alto del 3D la inquadra uguale
  frame: { width: number; height: number };
  // [est, sud, quota] in metri a partire dal traguardo, nel verso di gara
  points: [number, number, number][];
};

export type Track = {
  id: number;
  slug: string;
  name: string;
  country: string;
  dlcPack: string | null;
  layouts: Layout[];
};

export type Corner = {
  id: number;
  layoutId: number;
  number: number;
  name: string | null;
  direction: "left" | "right" | null;
  distanceM: number | null;
  notes: string | null;
};

export type TrackDetail = Omit<Track, "layouts"> & {
  layouts: (Layout & { corners: Corner[] })[];
};

export type CarSeries = "wec" | "elms";

export type CarVersion = {
  id: number;
  carId: number;
  series: CarSeries;
  year: number;
  // Solo se in quella stagione il gioco la chiama diversamente dal modello
  model: string | null;
  dlcPack: string | null;
};

export type Car = {
  id: number;
  slug: string;
  manufacturer: string;
  model: string;
  class: CarClass;
  versions: CarVersion[];
};

export type CornerRef = {
  id: number;
  cornerId: number;
  carVersionId: number;
  condition: TrackCondition;
  brakeMarker: string | null;
  brakePointM: number | null;
  brakePressurePct: number | null;
  entryGear: number | null;
  minGear: number | null;
  exitGear: number | null;
  minSpeedKph: number | null;
  throttleOnM: number | null;
  fullThrottleM: number | null;
  gameVersion: string | null;
  notes: string | null;
};

export type Setup = {
  id: number;
  carVersionId: number;
  layoutId: number;
  name: string;
  kind: SetupKind;
  condition: TrackCondition;
  params: Record<string, Record<string, string | number>>;
  gameVersion: string | null;
  notes: string | null;
};

export type LapTime = {
  id: number;
  lapTimeMs: number;
  sector1Ms: number | null;
  sector2Ms: number | null;
  sector3Ms: number | null;
  topSpeedKph: number | null;
  sessionType: SessionType;
  condition: TrackCondition;
  gameVersion: string | null;
  recordedAt: string;
};
