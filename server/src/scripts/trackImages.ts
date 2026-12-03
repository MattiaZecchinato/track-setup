import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { LAYOUT_ALIASES, trackLines, type LonLat } from "./trackSources.js";

// Tutti i tracciati escono dallo stesso disegno (tratto bianco, stesso spessore): le anteprime restano uniformi
const OUT_DIR = fileURLToPath(new URL("../../../web/public/tracks/", import.meta.url));

// EU-DEM 25 m in Europa, NED 10 m negli USA, SRTM 30 m altrove: OpenTopoData restituisce il primo dataset
// che ha il dato. NED misura il terreno: SRTM misura anche le tribune e a Daytona inventava 15 m di salita
const ELEVATION_URL = "https://api.opentopodata.org/v1/eudem25m,ned10m,srtm30m";
const ELEVATION_ATTRIBUTION = "Quote: EU-DEM (Copernicus), USGS NED e SRTM via opentopodata.org";
// Limiti dell'API pubblica: 100 punti per richiesta, 1 richiesta al secondo
const ELEVATION_BATCH = 100;
const ELEVATION_DELAY_MS = 1100;
const STEP_M = 20;
// I DEM hanno qualche metro di rumore: senza smussare i circuiti piatti sembrano ondulati
const SMOOTH_SIGMA_M = 40;

type Point = [number, number];

const SIZE = 1000;
const PAD = 40;
const EARTH_RADIUS_M = 6_371_008.8;

// Su pochi km la proiezione equirettangolare basta: si corregge solo la longitudine con cos(lat).
// x verso est, y verso sud, in metri
function project(coords: LonLat[]): Point[] {
  const lat0 = coords.reduce((sum, [, lat]) => sum + lat, 0) / coords.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const m = (Math.PI / 180) * EARTH_RADIUS_M;
  return coords.map(([lon, lat]) => [lon * k * m, -lat * m]);
}

function bounds(pts: Point[]) {
  const xs = pts.map(([x]) => x);
  const ys = pts.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { minX, minY, spanX: Math.max(...xs) - minX, spanY: Math.max(...ys) - minY };
}

function toSvg(pts: Point[], source: string): string {
  const { minX, minY, spanX, spanY } = bounds(pts);
  const scale = (SIZE - 2 * PAD) / Math.max(spanX, spanY);
  const width = Math.round(spanX * scale + 2 * PAD);
  const height = Math.round(spanY * scale + 2 * PAD);
  const d = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${((x - minX) * scale + PAD).toFixed(1)} ${((y - minY) * scale + PAD).toFixed(1)}`)
    .join(" ");

  // width/height danno all'<img> le proporzioni del disegno: la transizione verso il 3D le usa
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `<!-- ${source} -->`,
    `<path d="${d} Z" fill="none" stroke="#ffffff" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"/>`,
    `</svg>`,
    "",
  ].join("\n");
}

// Punti equidistanti lungo il giro chiuso, sia in metri che in lon/lat: la proiezione è lineare,
// quindi si interpolano entrambi con lo stesso parametro
function resample(coords: LonLat[], pts: Point[]): { pts: Point[]; coords: LonLat[] } {
  const ring = pts.map((p, i) => ({ p, c: coords[i] }));
  const [first, last] = [ring[0], ring[ring.length - 1]];
  if (first.p[0] !== last.p[0] || first.p[1] !== last.p[1]) ring.push(first);

  const cumulative = [0];
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1].p, ring[i].p];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cumulative[cumulative.length - 1];
  const count = Math.round(total / STEP_M);

  const out = { pts: [] as Point[], coords: [] as LonLat[] };
  let seg = 1;
  for (let k = 0; k < count; k++) {
    const d = (k * total) / count;
    while (cumulative[seg] < d) seg++;
    const t = (d - cumulative[seg - 1]) / (cumulative[seg] - cumulative[seg - 1] || 1);
    const [a, b] = [ring[seg - 1], ring[seg]];
    out.pts.push([a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t]);
    out.coords.push([a.c[0] + (b.c[0] - a.c[0]) * t, a.c[1] + (b.c[1] - a.c[1]) * t]);
  }
  return out;
}

let lastElevationRequest = 0;

async function fetchElevations(coords: LonLat[]): Promise<number[]> {
  const elevations: number[] = [];
  for (let i = 0; i < coords.length; i += ELEVATION_BATCH) {
    const wait = lastElevationRequest + ELEVATION_DELAY_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastElevationRequest = Date.now();

    const locations = coords
      .slice(i, i + ELEVATION_BATCH)
      .map(([lon, lat]) => `${lat.toFixed(6)},${lon.toFixed(6)}`)
      .join("|");
    const res = await fetch(`${ELEVATION_URL}?locations=${locations}`);
    if (!res.ok) throw new Error(`Quote: errore ${res.status} da ${ELEVATION_URL}`);
    const body = (await res.json()) as { results: { elevation: number | null }[] };
    for (const { elevation } of body.results) {
      if (elevation == null) throw new Error("Quote: un punto non è coperto dai dataset");
      elevations.push(elevation);
    }
  }
  return elevations;
}

// Media gaussiana sul giro chiuso (l'ultimo punto confina col primo)
function smoothLoop(values: number[], sigmaSamples: number): number[] {
  const radius = Math.ceil(sigmaSamples * 3);
  const weights = Array.from({ length: 2 * radius + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / (2 * sigmaSamples ** 2)));
  const n = values.length;
  return values.map((_, i) => {
    let sum = 0;
    let weightSum = 0;
    for (let j = -radius; j <= radius; j++) {
      const w = weights[j + radius];
      sum += values[(((i + j) % n) + n) % n] * w;
      weightSum += w;
    }
    return sum / weightSum;
  });
}

async function toModel(coords: LonLat[], pts: Point[], source: string) {
  const { minX, minY, spanX, spanY } = bounds(pts);
  // Stessa cornice dell'SVG (margine PAD compreso), così la vista dall'alto combacia con l'immagine 2D
  const pad = (Math.max(spanX, spanY) * PAD) / (SIZE - 2 * PAD);
  const cx = minX + spanX / 2;
  const cy = minY + spanY / 2;

  const samples = resample(coords, pts);
  const elevations = smoothLoop(await fetchElevations(samples.coords), SMOOTH_SIGMA_M / STEP_M);
  const round = (v: number) => Math.round(v * 10) / 10;

  return {
    attribution: `${source} · ${ELEVATION_ATTRIBUTION}`,
    frame: { width: round(spanX + 2 * pad), height: round(spanY + 2 * pad) },
    // [est, sud, quota] in metri, origine al centro della cornice, a partire dal traguardo
    points: samples.pts.map(([x, y], i) => [round(x - cx), round(y - cy), round(elevations[i])]),
  };
}

// npm run tracks:images -- le-mans bahrain.outer → rigenera solo quelli (le quote hanno un limite giornaliero)
const only = process.argv.slice(2);

await mkdir(OUT_DIR, { recursive: true });
for await (const { asset, coords, source } of trackLines(only)) {
  const pts = project(coords);
  await writeFile(`${OUT_DIR}${asset}.svg`, toSvg(pts, source));
  await writeFile(`${OUT_DIR}${asset}.json`, JSON.stringify(await toModel(coords, pts, source)));
  console.log(`✓ ${asset}`);
}

// Layout con lo stesso tracciato del principale: stessi file, così l'anteprima e il 3D ci sono anche per loro
for (const [alias, target] of Object.entries(LAYOUT_ALIASES)) {
  if (only.length > 0 && !only.includes(alias) && !only.includes(target)) continue;
  for (const ext of ["svg", "json"]) await copyFile(`${OUT_DIR}${target}.${ext}`, `${OUT_DIR}${alias}.${ext}`);
  console.log(`✓ ${alias} (come ${target})`);
}
