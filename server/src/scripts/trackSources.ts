// Da dove arriva la linea di ogni tracciato: un giro chiuso in [lon, lat] che parte dal traguardo, nel verso di gara.
// Condiviso da tracks:images (SVG + 3D) e tracks:corners (curve).

export type LonLat = [number, number];
export type TrackLine = {
  slug: string;
  coords: LonLat[];
  source: string;
  // Solo per i circuiti F1: contorno di cronometraggio sovrapposto alla nostra linea
  f1?: { circuit: F1Circuit; toLonLat: (x: number, y: number) => LonLat };
};

// Tracciati F1 in GeoJSON (licenza MIT). Il disegno è buono ma il primo punto non sempre è sul traguardo
// (Silverstone parte dal vecchio, a Woodcote): partenza e verso si correggono col contorno F1 qui sotto
const BACINGER_URL = "https://raw.githubusercontent.com/bacinger/f1-circuits/master/f1-circuits.geojson";
export const BACINGER_IDS: Record<string, string> = {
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

// Cronometraggio F1 (api.multiviewer.app, la fonte che usa FastF1): contorno del giro preso dalla telemetria,
// che parte dalla linea del traguardo, e posizione di ogni curva. [chiave circuito, anno con il layout giusto]
const MULTIVIEWER_URL = "https://api.multiviewer.app/api/v1/circuits";
export const F1_CIRCUITS: Record<string, [number, number]> = {
  spa: [7, 2021],
  monza: [39, 2021],
  portimao: [147, 2021],
  bahrain: [63, 2022],
  imola: [6, 2022],
  cota: [9, 2021],
  interlagos: [14, 2023],
  lusail: [150, 2023],
  silverstone: [2, 2022],
  "paul-ricard": [28, 2022],
  // 2023: senza la chicane finale, come il tracciato di bacinger
  barcelona: [15, 2023],
};
// Oltre questo scarto medio i due tracciati non sono lo stesso layout: meglio non fidarsi della sovrapposizione
const F1_FIT_MAX_ERROR_M = 20;

export type F1Circuit = {
  x: number[];
  y: number[];
  corners: { number: number; letter?: string; trackPosition: { x: number; y: number } }[];
};

type OsmTrack =
  | {
      // Vie candidate da Overpass: le raceway dell'area
      query: string;
      // Vie da non usare mai (corsia box, varianti corte...): id OSM
      exclude?: number[];
      // Punti di passaggio [lon, lat] nel verso di gara: il primo è la linea del traguardo.
      // Il giro è il percorso più breve che li tocca in ordine, quindi servono dove ci sono bivi
      via: LonLat[];
    }
  | {
      // Relazione OSM del giro (route=raceway): ha i tratti del giro e il nodo del traguardo
      relation: number;
      // Punti di passaggio dopo il traguardo, nel verso di gara
      via: LonLat[];
    };

// Circuiti che bacinger non ha: linea da OpenStreetMap (ODbL).
// Traguardo: non è mappato in OSM, si usa la metà della corsia box lungo il rettilineo principale (approssimato).
export const OSM_TRACKS: Record<string, OsmTrack> = {
  // Metà del giro è su strade pubbliche: la relazione "Circuit des 24 Heures du Mans" le collega e ha il traguardo
  "le-mans": {
    relation: 2126739,
    via: [[0.2430, 47.9145]], // Virage de Mulsanne
  },
  sebring: {
    query: `[out:json][timeout:90];way["highway"="raceway"](27.44,-81.37,27.47,-81.33);out geom;`,
    // Corsia box: corre a pochi metri dal rettilineo e il traguardo ci si aggancerebbe
    exclude: [1041893718, 1041888710, 1041893719],
    via: [
      [-81.35268, 27.45012],
      [-81.3527, 27.4535], // Gurney Bend
      [-81.3578, 27.4532], // Hairpin
      [-81.3525, 27.4571], // Cunningham Corner
      [-81.3481, 27.4567], // Tower Turn
      [-81.3463, 27.4503], // Gendebien Bend
      [-81.3469, 27.4485], // Le Mans Curve
      [-81.3570, 27.4485], // Sunset Bend
    ],
  },
  fuji: {
    // Il circuito GP è un'unica via chiusa: prenderla per nome esclude il bypass della chicane Dunlop
    query: `[out:json][timeout:90];way["highway"="raceway"]["name"="Fuji Speedway"](35.355,138.91,35.385,138.945);out geom;`,
    via: [
      [138.92765, 35.37235],
      [138.9238, 35.3655], // chicane Dunlop
    ],
  },
  // Road Course (3,56 miglia): tri-ovale, campo interno, sopraelevata 1-2, Le Mans Chicane sul rettilineo opposto
  daytona: {
    query: `[out:json][timeout:90];way["highway"="raceway"](29.175,-81.08,29.195,-81.06);out geom;`,
    // Corsie box (ovale e road course)
    exclude: [352067003, 198465568, 198465570],
    via: [
      [-81.07206, 29.18747],
      [-81.0699, 29.1868], // International Horseshoe
      [-81.072, 29.1826], // Dogleg
      [-81.0725, 29.1801], // West Horseshoe
      // Sopraelevata 1-2: senza, il percorso più breve userebbe la scorciatoia della pista moto
      [-81.0713, 29.1785],
      [-81.0648, 29.185], // Le Mans Chicane
    ],
  },
  "laguna-seca": {
    query: `[out:json][timeout:90];way["highway"="raceway"](36.578,-121.76,36.592,-121.745);out geom;`,
    exclude: [109859349], // corsia box
    via: [
      [-121.75666, 36.58624],
      [-121.7494, 36.585], // Corkscrew
    ],
  },
};

const OVERPASS_SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const USER_AGENT = "track-setup/0.1 (uso personale)";

type OsmWay = {
  type: "way";
  id: number;
  nodes: number[];
  geometry: { lat: number; lon: number }[];
  tags?: Record<string, string>;
};

// Overpass pubblico è spesso saturo: si riprova alternando i server, con attese crescenti
export async function overpass<T = { elements: OsmWay[] }>(query: string): Promise<T> {
  let lastError = "";
  for (let attempt = 0; attempt < 8; attempt++) {
    const server = OVERPASS_SERVERS[attempt % OVERPASS_SERVERS.length];
    try {
      const res = await fetch(server, {
        method: "POST",
        headers: { "User-Agent": USER_AGENT },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(150_000),
      });
      const text = await res.text();
      if (res.ok && text.startsWith("{")) return JSON.parse(text) as T;
      lastError = `${server}: ${res.status}`;
    } catch (error) {
      lastError = `${server}: ${(error as Error).message}`;
    }
    await new Promise((resolve) => setTimeout(resolve, 4000 * (attempt + 1)));
  }
  throw new Error(`Overpass non risponde (${lastError})`);
}

// only vuoto = tutti
export async function loadTrackLines(only: string[] = []): Promise<TrackLine[]> {
  const wanted = (slug: string) => only.length === 0 || only.includes(slug);
  const lines: TrackLine[] = [];

  const res = await fetch(BACINGER_URL);
  if (!res.ok) throw new Error(`Download fallito (${res.status}) da ${BACINGER_URL}`);
  const { features } = (await res.json()) as {
    features: { properties: { id: string }; geometry: { type: string; coordinates: LonLat[] } }[];
  };
  for (const [slug, id] of Object.entries(BACINGER_IDS)) {
    if (!wanted(slug)) continue;
    const feature = features.find((f) => f.properties.id === id);
    if (!feature || feature.geometry.type !== "LineString") {
      console.warn(`✗ ${slug}: "${id}" non trovato in bacinger/f1-circuits`);
      continue;
    }
    // Il GeoJSON ripete il primo punto in fondo: qui serve il giro aperto
    let coords = feature.geometry.coordinates.slice(0, -1);
    let f1: TrackLine["f1"];
    const circuit = await fetchF1Circuit(slug);
    if (circuit) {
      const fit = fitF1(coords, circuit);
      if (fit.error <= F1_FIT_MAX_ERROR_M) {
        if (fit.reversed) coords = coords.reverse();
        coords = startAt(coords, fit.toLonLat(circuit.x[0], circuit.y[0]));
        f1 = { circuit, toLonLat: fit.toLonLat };
      } else {
        console.warn(`! ${slug}: il contorno F1 non combacia (scarto medio ${Math.round(fit.error)} m), resta la partenza di bacinger`);
      }
    }
    lines.push({ slug, coords, source: "Tracciato: bacinger/f1-circuits (MIT)", f1 });
  }

  for (const [slug, track] of Object.entries(OSM_TRACKS)) {
    if (!wanted(slug)) continue;
    let coords: LonLat[];
    if ("relation" in track) {
      const { ways, startFinish } = await fetchRelation(track.relation);
      if (!startFinish) throw new Error(`${slug}: la relazione ${track.relation} non ha il nodo start-finish`);
      coords = routeLoop(ways, [startFinish, ...track.via]);
    } else {
      const { elements } = await overpass(track.query);
      const ways = elements.filter((w) => w.type === "way" && !track.exclude?.includes(w.id));
      coords = routeLoop(ways, track.via);
    }
    lines.push({ slug, coords, source: "Tracciato: © OpenStreetMap contributors (ODbL)" });
  }
  return lines;
}

// Dall'API principale di OSM, che per una relazione sola è più affidabile di Overpass.
// Si tengono i tratti del giro (ruolo vuoto o forward): la corsia box ha ruolo pit_lane
async function fetchRelation(id: number): Promise<{ ways: OsmWay[]; startFinish: LonLat | null }> {
  const url = `https://api.openstreetmap.org/api/0.6/relation/${id}/full.json`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`Relazione OSM: errore ${res.status} da ${url}`);
  type Element =
    | { type: "node"; id: number; lat: number; lon: number }
    | { type: "way"; id: number; nodes: number[]; tags?: Record<string, string> }
    | { type: "relation"; id: number; members: { type: string; ref: number; role: string }[] };
  const { elements } = (await res.json()) as { elements: Element[] };
  const nodes = new Map<number, { lat: number; lon: number }>();
  const ways = new Map<number, Extract<Element, { type: "way" }>>();
  let relation: Extract<Element, { type: "relation" }> | undefined;
  for (const e of elements) {
    if (e.type === "node") nodes.set(e.id, e);
    else if (e.type === "way") ways.set(e.id, e);
    else if (e.id === id) relation = e;
  }
  if (!relation) throw new Error(`Relazione OSM ${id} non trovata`);

  const lapWays = relation.members
    .filter((m) => m.type === "way" && (m.role === "" || m.role === "forward"))
    .map((m) => ways.get(m.ref)!)
    .map((w): OsmWay => ({ type: "way", id: w.id, nodes: w.nodes, tags: w.tags, geometry: w.nodes.map((n) => nodes.get(n)!) }));
  const finish = relation.members.find((m) => m.type === "node" && m.role === "start-finish");
  const finishNode = finish && nodes.get(finish.ref);
  return { ways: lapWays, startFinish: finishNode ? [finishNode.lon, finishNode.lat] : null };
}

async function fetchF1Circuit(slug: string): Promise<F1Circuit | null> {
  const entry = F1_CIRCUITS[slug];
  if (!entry) return null;
  const url = `${MULTIVIEWER_URL}/${entry[0]}/${entry[1]}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`errore ${res.status}`);
    return (await res.json()) as F1Circuit;
  } catch (error) {
    console.warn(`! ${slug}: contorno F1 non disponibile (${(error as Error).message} da ${url})`);
    return null;
  }
}

type Point = [number, number];
const FIT_SAMPLES = 400;

// Sovrappone il contorno F1 (coordinate locali, unità e rotazione sue) alla nostra linea: similitudine
// (scala, rotazione, traslazione, eventuale specchiatura) cercando anche lo sfasamento della partenza e il verso
function fitF1(coords: LonLat[], circuit: F1Circuit) {
  const lat0 = coords.reduce((sum, [, lat]) => sum + lat, 0) / coords.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const toMeters = ([lon, lat]: LonLat): Point => [lon * k * 111_195, lat * 111_195];
  const toLonLat = ([x, y]: Point): LonLat => [x / (k * 111_195), y / 111_195];

  const forward = resampleLoop(coords.map(toMeters), FIT_SAMPLES);
  const f1 = resampleLoop(
    circuit.x.map((x, i): Point => [x, circuit.y[i]]),
    FIT_SAMPLES,
  );
  let best = { error: Infinity, reversed: false, map: (p: Point) => p };
  for (const reversed of [false, true]) {
    const ours = reversed ? [...forward].reverse() : forward;
    for (const mirrored of [false, true]) {
      for (let shift = 0; shift < FIT_SAMPLES; shift++) {
        const target = ours.map((_, i) => ours[(i + shift) % FIT_SAMPLES]);
        const fit = similarity(f1, target, mirrored);
        if (fit.error < best.error) best = { ...fit, reversed };
      }
    }
  }
  return { error: best.error, reversed: best.reversed, toLonLat: (x: number, y: number) => toLonLat(best.map([x, y])) };
}

// Umeyama in 2D: la similitudine che porta a su b con il minimo scarto quadratico
function similarity(a: Point[], b: Point[], mirrored: boolean) {
  const n = a.length;
  const src = mirrored ? a.map(([x, y]): Point => [x, -y]) : a;
  const mean = (pts: Point[]) => pts.reduce((m, [x, y]): Point => [m[0] + x / n, m[1] + y / n], [0, 0]);
  const [ma, mb] = [mean(src), mean(b)];
  let dot = 0;
  let cross = 0;
  let variance = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = [src[i][0] - ma[0], src[i][1] - ma[1]];
    const [bx, by] = [b[i][0] - mb[0], b[i][1] - mb[1]];
    dot += ax * bx + ay * by;
    cross += ax * by - ay * bx;
    variance += ax * ax + ay * ay;
  }
  const scale = Math.hypot(dot, cross) / variance;
  const [cos, sin] = [dot / Math.hypot(dot, cross), cross / Math.hypot(dot, cross)];
  const map = ([x, y]: Point): Point => {
    const [dx, dy] = [x - ma[0], (mirrored ? -y : y) - ma[1]];
    return [scale * (cos * dx - sin * dy) + mb[0], scale * (sin * dx + cos * dy) + mb[1]];
  };
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const [x, y] = map(a[i]);
    sum += (x - b[i][0]) ** 2 + (y - b[i][1]) ** 2;
  }
  return { error: Math.sqrt(sum / n), map };
}

// n punti equidistanti lungo un giro chiuso
function resampleLoop(pts: Point[], n: number): Point[] {
  const ring = [...pts, pts[0]];
  const steps = ring.slice(1).map((p, i) => Math.hypot(p[0] - ring[i][0], p[1] - ring[i][1]));
  const total = steps.reduce((a, b) => a + b, 0);
  const out: Point[] = [];
  let i = 0;
  let walked = 0;
  for (let j = 0; j < n; j++) {
    const d = (j * total) / n;
    while (walked + steps[i] < d) walked += steps[i++];
    const t = (d - walked) / (steps[i] || 1);
    out.push([ring[i][0] + (ring[i + 1][0] - ring[i][0]) * t, ring[i][1] + (ring[i + 1][1] - ring[i][1]) * t]);
  }
  return out;
}

// Metri approssimati tra due punti vicini (equirettangolare): su pochi km basta
function distance([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const k = Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
  return Math.hypot((lon2 - lon1) * k, lat2 - lat1) * 111_195;
}

// Giro chiuso che tocca i punti di passaggio in ordine, sul grafo dei nodi delle vie OSM
function routeLoop(ways: OsmWay[], via: LonLat[]): LonLat[] {
  const coord = new Map<number, LonLat>();
  const links = new Map<number, { to: number; d: number }[]>();
  const link = (a: number, b: number) => {
    links.set(a, [...(links.get(a) ?? []), { to: b, d: distance(coord.get(a)!, coord.get(b)!) }]);
  };
  for (const way of ways) {
    // Sulle piste i sensi unici di OSM sono il verso di gara: il percorso li rispetta
    const oneway = way.tags?.oneway;
    way.nodes.forEach((node, i) => {
      coord.set(node, [way.geometry[i].lon, way.geometry[i].lat]);
      if (i === 0) return;
      const previous = way.nodes[i - 1];
      if (oneway !== "-1") link(previous, node);
      if (oneway !== "yes") link(node, previous);
    });
  }

  const nodes = [...coord.keys()];
  const snap = (p: LonLat) => nodes.reduce((best, n) => (distance(coord.get(n)!, p) < distance(coord.get(best)!, p) ? n : best));
  const stops = via.map(snap);

  const path: number[] = [];
  stops.forEach((from, i) => {
    const leg = shortestPath(links, from, stops[(i + 1) % stops.length]);
    if (!leg) throw new Error(`Nessun percorso tra i punti di passaggio ${i} e ${(i + 1) % stops.length}`);
    path.push(...leg.slice(0, -1));
  });
  return startAt(
    path.map((n) => coord.get(n)!),
    via[0],
  );
}

function shortestPath(links: Map<number, { to: number; d: number }[]>, from: number, to: number): number[] | null {
  const dist = new Map<number, number>([[from, 0]]);
  const previous = new Map<number, number>();
  const done = new Set<number>();
  // Coda di priorità semplice: i grafi dei circuiti hanno poche migliaia di nodi
  const queue: [number, number][] = [[0, from]];
  while (queue.length > 0) {
    let best = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i][0] < queue[best][0]) best = i;
    const [d, node] = queue.splice(best, 1)[0];
    if (done.has(node)) continue;
    if (node === to) break;
    done.add(node);
    for (const { to: next, d: step } of links.get(node) ?? []) {
      if (d + step < (dist.get(next) ?? Infinity)) {
        dist.set(next, d + step);
        previous.set(next, node);
        queue.push([d + step, next]);
      }
    }
  }
  if (!dist.has(to)) return null;
  const path = [to];
  while (path[0] !== from) path.unshift(previous.get(path[0])!);
  return path;
}

// Ruota il giro perché parta dal punto della linea più vicino al traguardo (anche a metà di un segmento)
function startAt(loop: LonLat[], finish: LonLat): LonLat[] {
  let best = { i: 0, t: 0, d: Infinity };
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length];
    const k = Math.cos((finish[1] * Math.PI) / 180);
    const [ax, ay, bx, by, px, py] = [a[0] * k, a[1], b[0] * k, b[1], finish[0] * k, finish[1]];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-18;
    const t = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len2));
    const d = Math.hypot(ax + (bx - ax) * t - px, ay + (by - ay) * t - py);
    if (d < best.d) best = { i, t, d };
  });
  const a = loop[best.i];
  const b = loop[(best.i + 1) % loop.length];
  const start: LonLat = [a[0] + (b[0] - a[0]) * best.t, a[1] + (b[1] - a[1]) * best.t];
  return [start, ...loop.slice(best.i + 1), ...loop.slice(0, best.i + 1)];
}
