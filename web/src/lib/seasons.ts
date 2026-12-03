import type { Car, CarSeries, CarVersion } from "./types";

export const SERIES_LABEL: Record<CarSeries, string> = { wec: "WEC", elms: "ELMS" };
// Come nel gioco: WEC prima di ELMS, e dentro ogni campionato dalla stagione più recente
export const SERIES_ORDER: CarSeries[] = ["wec", "elms"];

export type Season = { key: string; series: CarSeries; year: number; label: string };

export function seasonOf({ series, year }: Pick<CarVersion, "series" | "year">): Season {
  return { key: `${series}-${year}`, series, year, label: `${SERIES_LABEL[series]} ${year}` };
}

export function compareSeasons(a: Season, b: Season): number {
  return SERIES_ORDER.indexOf(a.series) - SERIES_ORDER.indexOf(b.series) || b.year - a.year;
}

export function listSeasons(versions: CarVersion[]): Season[] {
  const byKey = new Map(versions.map((version) => [seasonOf(version).key, seasonOf(version)]));
  return [...byKey.values()].sort(compareSeasons);
}

export function versionIn(car: Car, seasonKey: string): CarVersion | undefined {
  return car.versions.find((version) => seasonOf(version).key === seasonKey);
}

export function versionModel(car: Car, version: CarVersion): string {
  return version.model ?? car.model;
}

// File statici generati da npm run cars:sync
export function versionImage(car: Car, version: CarVersion): string {
  return `/cars/${car.slug}-${seasonOf(version).key}.webp`;
}
