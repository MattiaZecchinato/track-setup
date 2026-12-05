import type {
  Car,
  CornerRef,
  ImportStatus,
  LapTime,
  MyLap,
  Profile,
  ProfileInput,
  Setup,
  Track,
  TrackDetail,
  TrackModel,
  User,
} from "./types";

type AuthResponse = { user: User | null };

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Errore ${res.status} da ${url}`);
  }
  return res.json() as Promise<T>;
}

const sendJson = <T>(method: "POST" | "PUT", url: string, body?: unknown) =>
  getJson<T>(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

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
  me: () => getJson<AuthResponse>("/api/auth/me"),
  login: (body: { email: string; password: string }) => sendJson<AuthResponse>("POST", "/api/auth/login", body),
  register: (body: { email: string; password: string; displayName: string }) =>
    sendJson<AuthResponse>("POST", "/api/auth/register", body),
  logout: () => sendJson<{ ok: true }>("POST", "/api/auth/logout"),
  profile: () => getJson<Profile>("/api/profile"),
  saveProfile: (body: ProfileInput) => sendJson<Omit<Profile, "detectedDriverName">>("PUT", "/api/profile", body),
  imports: () => getJson<ImportStatus>("/api/imports"),
  runImport: () => sendJson<ImportStatus>("POST", "/api/imports"),
  myLaps: (layoutId: number) => getJson<MyLap[]>(`/api/layouts/${layoutId}/my-laps`),
};
