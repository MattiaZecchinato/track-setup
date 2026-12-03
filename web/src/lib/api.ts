import type { Car, CornerRef, LapTime, Setup, Track, TrackDetail, TrackModel } from "./types";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Errore ${res.status} da ${url}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  tracks: () => getJson<Track[]>("/api/tracks"),
  track: (slug: string) => getJson<TrackDetail>(`/api/tracks/${encodeURIComponent(slug)}`),
  // File statico: esiste solo per i circuiti che hanno anche l'SVG
  trackModel: (slug: string) => getJson<TrackModel>(`/tracks/${encodeURIComponent(slug)}.json`),
  cars: () => getJson<Car[]>("/api/cars"),
  cornerRefs: (layoutId: number, carVersionId: number) =>
    getJson<CornerRef[]>(`/api/layouts/${layoutId}/corner-refs?carVersionId=${carVersionId}`),
  setups: (layoutId: number, carVersionId: number) =>
    getJson<Setup[]>(`/api/setups?layoutId=${layoutId}&carVersionId=${carVersionId}`),
  lapTimes: (layoutId: number, carVersionId: number) =>
    getJson<LapTime[]>(`/api/lap-times?layoutId=${layoutId}&carVersionId=${carVersionId}`),
};
