import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Tracciati F1 in GeoJSON (licenza MIT): coprono 11 dei circuiti LMU.
// Le Mans, Sebring, Fuji, Daytona e Laguna Seca non ci sono: per ora il frontend mostra un segnaposto.
const SOURCE_URL = "https://raw.githubusercontent.com/bacinger/f1-circuits/master/f1-circuits.geojson";
const OUT_DIR = fileURLToPath(new URL("../../../web/public/tracks/", import.meta.url));

const SOURCE_IDS: Record<string, string> = {
  spa: "be-1925",
  monza: "it-1922",
  portimao: "pt-2008",
  bahrain: "bh-2002",
  imola: "it-1953",
  cota: "us-2012",
  interlagos: "br-1940",
  lusail: "qa-2004",
  silverstone: "gb-1948",
  "paul-ricard": "fr-1969",
  barcelona: "es-1991",
};

type Feature = {
  properties: { id: string };
  geometry: { type: string; coordinates: [number, number][] };
};

const SIZE = 1000;
const PAD = 40;

function toSvg(coords: [number, number][]): string {
  // Su pochi km la proiezione equirettangolare basta: si corregge solo la longitudine con cos(lat)
  const lat0 = coords.reduce((sum, [, lat]) => sum + lat, 0) / coords.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const pts = coords.map(([lon, lat]) => [lon * k, -lat]);
  const xs = pts.map(([x]) => x);
  const ys = pts.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX;
  const spanY = Math.max(...ys) - minY;
  const scale = (SIZE - 2 * PAD) / Math.max(spanX, spanY);
  const width = Math.round(spanX * scale + 2 * PAD);
  const height = Math.round(spanY * scale + 2 * PAD);
  const d = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${((x - minX) * scale + PAD).toFixed(1)} ${((y - minY) * scale + PAD).toFixed(1)}`)
    .join(" ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">`,
    `<!-- Tracciato: github.com/bacinger/f1-circuits (MIT) -->`,
    `<path d="${d} Z" fill="none" stroke="#e4e4e7" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>`,
    `</svg>`,
    "",
  ].join("\n");
}

const res = await fetch(SOURCE_URL);
if (!res.ok) throw new Error(`Download fallito (${res.status}) da ${SOURCE_URL}`);
const { features } = (await res.json()) as { features: Feature[] };

await mkdir(OUT_DIR, { recursive: true });
for (const [slug, id] of Object.entries(SOURCE_IDS)) {
  const feature = features.find((f) => f.properties.id === id);
  if (!feature || feature.geometry.type !== "LineString") {
    console.warn(`✗ ${slug}: "${id}" non trovato nella sorgente`);
    continue;
  }
  await writeFile(`${OUT_DIR}${slug}.svg`, toSvg(feature.geometry.coordinates));
  console.log(`✓ ${slug}`);
}
