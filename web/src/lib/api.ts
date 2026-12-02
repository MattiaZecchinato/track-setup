import type { Car, CornerRef, LapTime, Setup, Track, TrackDetail } from "./types";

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
  cars: () => getJson<Car[]>("/api/cars"),
  cornerRefs: (layoutId: number, carId: number) =>
    getJson<CornerRef[]>(`/api/layouts/${layoutId}/corner-refs?carId=${carId}`),
  setups: (layoutId: number, carId: number) =>
    getJson<Setup[]>(`/api/setups?layoutId=${layoutId}&carId=${carId}`),
  lapTimes: (layoutId: number, carId: number) =>
    getJson<LapTime[]>(`/api/lap-times?layoutId=${layoutId}&carId=${carId}`),
};
