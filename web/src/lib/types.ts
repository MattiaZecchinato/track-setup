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
  isDefault: boolean;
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

export type Car = {
  id: number;
  slug: string;
  manufacturer: string;
  model: string;
  class: CarClass;
  dlcPack: string | null;
};

export type CornerRef = {
  id: number;
  cornerId: number;
  carId: number;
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
  carId: number;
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
