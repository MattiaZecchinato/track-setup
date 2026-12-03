import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { TRACKS } from "../db/seedData.js";
import { F1_CIRCUITS, loadTrackLines, overpass, type LonLat } from "./trackSources.js";

// Curve dei circuiti F1: numero e posizione dal cronometraggio F1 (contorno sovrapposto alla nostra linea,
// vedi trackSources), nome dal tratto di pista OpenStreetMap che passa lì. Il risultato va in db/cornersData.ts.
const OUT_FILE = fileURLToPath(new URL("../db/cornersData.ts", import.meta.url));

// I nomi giusti cadono entro una dozzina di metri; oltre, la curva è a cavallo di due tratti e il nome è incerto
const NAME_MAX_DISTANCE_M = 15;
// Tratti con nome che non sono curve: corsia box, varianti, rettilinei, numerazioni generiche
const NOT_A_CORNER =
  /pit|box|lane|circuit|course|layout|track|kart|moto|drift|drag|penalty|paddock|oval|autodromo|autódromo|straight|^rettifilo|^raccordo\b|^reta\b|^recta\b|ligne droite|^turn\s*\d+$|^curva\s*\d+$|^t\d+$/i;

type CornerSeed = { number: number; name: string | null; distanceM: number };
type NamedWay = { name: string; points: LonLat[] };

// Metri dal punto p al segmento a-b, e a che frazione del segmento cade la sua proiezione
function projectOnSegment(p: LonLat, a: LonLat, b: LonLat): { d: number; t: number } {
  const k = Math.cos((p[1] * Math.PI) / 180);
  const [ax, ay, bx, by, px, py] = [a[0] * k, a[1], b[0] * k, b[1], p[0] * k, p[1]];
  const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-18;
  const t = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len2));
  return { d: Math.hypot(ax + (bx - ax) * t - px, ay + (by - ay) * t - py) * 111_195, t };
}

function metersBetween([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const k = Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
  return Math.hypot((lon2 - lon1) * k, lat2 - lat1) * 111_195;
}

function distanceToWay(p: LonLat, way: LonLat[]): number {
  let best = Infinity;
  for (let i = 1; i < way.length; i++) best = Math.min(best, projectOnSegment(p, way[i - 1], way[i]).d);
  return best;
}

// Frazione di giro del punto della linea più vicino a p (la linea parte dal traguardo)
function fractionAlong(loop: LonLat[], p: LonLat): number {
  const ring = [...loop, loop[0]];
  let walked = 0;
  let best = { d: Infinity, at: 0 };
  for (let i = 1; i < ring.length; i++) {
    const step = metersBetween(ring[i - 1], ring[i]);
    const { d, t } = projectOnSegment(p, ring[i - 1], ring[i]);
    if (d < best.d) best = { d, at: walked + t * step };
    walked += step;
  }
  return best.at / walked;
}

async function namedWaysAround(loop: LonLat[]): Promise<NamedWay[]> {
  const lons = loop.map(([lon]) => lon);
  const lats = loop.map(([, lat]) => lat);
  const m = 0.002;
  const bbox = [Math.min(...lats) - m, Math.min(...lons) - m, Math.max(...lats) + m, Math.max(...lons) + m].join(",");
  const { elements } = await overpass(`[out:json][timeout:90];way["highway"="raceway"]["name"](${bbox});out geom;`);
  return elements
    .filter((w) => w.tags?.name && !NOT_A_CORNER.test(w.tags.name))
    .map((w) => ({ name: w.tags!.name, points: w.geometry.map((g): LonLat => [g.lon, g.lat]) }));
}

const result: Record<string, CornerSeed[]> = {};
for (const line of await loadTrackLines(Object.keys(F1_CIRCUITS))) {
  if (!line.f1) {
    console.warn(`✗ ${line.asset}: senza contorno F1 sovrapposto le curve non si possono posizionare`);
    continue;
  }
  const { circuit, toLonLat } = line.f1;
  const lap = TRACKS.find((t) => t.slug === line.asset)?.layouts.find((l) => l.isDefault)?.lengthM;
  const lineLength = line.coords.reduce((sum, p, i) => sum + metersBetween(p, line.coords[(i + 1) % line.coords.length]), 0);
  const ways = await namedWaysAround(line.coords);

  result[line.asset] = circuit.corners
    .filter((c) => !c.letter)
    .map((c) => {
      const at = toLonLat(c.trackPosition.x, c.trackPosition.y);
      const nearest = ways
        .map((w) => ({ name: w.name, d: distanceToWay(at, w.points) }))
        .sort((a, b) => a.d - b.d)[0];
      return {
        number: c.number,
        name: nearest && nearest.d <= NAME_MAX_DISTANCE_M ? nearest.name : null,
        // Metri sulla lunghezza ufficiale, che è quella del giro in gioco; se manca, sulla nostra linea
        distanceM: Math.round(fractionAlong(line.coords, at) * (lap ?? lineLength)),
      };
    });
  const named = result[line.asset].filter((c) => c.name).length;
  console.log(`✓ ${line.asset}: ${result[line.asset].length} curve, ${named} con nome`);
  console.log(`  ${result[line.asset].map((c) => `${c.number}${c.name ? ` ${c.name}` : ""}`).join(" · ")}`);
}

const body = Object.entries(result)
  .map(([slug, list]) => `  ${JSON.stringify(slug)}: [\n${list.map((c) => `    ${JSON.stringify(c)},`).join("\n")}\n  ],`)
  .join("\n");
await writeFile(
  OUT_FILE,
  [
    "// Generato da npm run tracks:corners: rilanciarlo sovrascrive le modifiche fatte a mano.",
    "// Numeri e posizioni: cronometraggio F1 (api.multiviewer.app). Nomi: tratti di pista OpenStreetMap (ODbL)",
    "// che passano entro 15 m dalla curva; null dove OSM non ha un nome affidabile.",
    "// distanceM: metri dal traguardo sulla lunghezza ufficiale del layout principale.",
    "",
    "export const CORNERS: Record<string, { number: number; name: string | null; distanceM: number }[]> = {",
    body,
    "};",
    "",
  ].join("\n"),
);
console.log(`Scritto ${OUT_FILE}`);
