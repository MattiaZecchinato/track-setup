import type { CarClass, SessionType, SetupKind, TrackCondition } from "./types";

export const CLASS_ORDER: CarClass[] = ["hypercar", "lmp2", "lmp3", "lmgt3", "lmgte"];

export const CLASS_LABEL: Record<CarClass, string> = {
  hypercar: "Hypercar",
  lmp2: "LMP2",
  lmp3: "LMP3",
  lmgt3: "LMGT3",
  lmgte: "LMGTE",
};

export const CONDITION_LABEL: Record<TrackCondition, string> = {
  dry: "Asciutto",
  damp: "Umido",
  wet: "Bagnato",
};

export const SETUP_KIND_LABEL: Record<SetupKind, string> = {
  qualifying: "Qualifica",
  race: "Gara",
  safe: "Stabile",
};

export const SESSION_LABEL: Record<SessionType, string> = {
  practice: "Prove",
  qualifying: "Qualifica",
  race: "Gara",
  hotlap: "Giro secco",
};

const dateTime = new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short" });

export function formatDateTime(value: string | Date): string {
  return dateTime.format(new Date(value));
}

const regionNames = new Intl.DisplayNames(["it"], { type: "region" });

export function countryName(code: string): string {
  return regionNames.of(code) ?? code;
}

export function formatLapTime(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const seconds = ((ms % 60_000) / 1000).toFixed(3).padStart(6, "0");
  return minutes > 0 ? `${minutes}:${seconds}` : seconds;
}

export function formatKm(meters: number): string {
  return `${(meters / 1000).toLocaleString("it-IT", { minimumFractionDigits: 3 })} km`;
}
