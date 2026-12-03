// Da dove arriva la linea di ogni tracciato: un giro chiuso in [lon, lat] che parte dal traguardo, nel verso di gara.
// Condiviso da tracks:images (SVG + 3D) e tracks:corners (curve).

export type LonLat = [number, number];
export type TrackLine = {
  // Nome dei file in web/public/tracks: "bahrain" per il layout principale, "bahrain.outer" per gli altri
  asset: string;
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
      // Vie candidate: le raceway del riquadro [sud, ovest, nord, est], eventualmente solo con quel nome,
      // più altre vie per id (un bypass che non è raceway o ha un altro nome)
      area: { bbox: [number, number, number, number]; name?: string; add?: number[] };
      // Vie da non usare mai (corsia box, varianti corte...): id OSM
      exclude?: number[];
      // Punti di passaggio [lon, lat] nel verso di gara: il primo è la linea del traguardo.
      // Il giro è il percorso più breve che li tocca in ordine, quindi servono dove ci sono bivi
      via: LonLat[];
    }
  | {
      // Relazione OSM del giro: ha i tratti del giro e a volte il nodo del traguardo
      relation: number;
      // Tratti da togliere (chicane saltate) o da aggiungere (la strada che le salta): id OSM
      exclude?: number[];
      add?: number[];
      // Traguardo, se la relazione non ha il nodo start-finish
      start?: LonLat;
      // Punti di passaggio dopo il traguardo, nel verso di gara
      via: LonLat[];
    };

// Circuiti e layout che bacinger non ha: linea da OpenStreetMap (ODbL). Chiave = asset (vedi TrackLine).
// Traguardo: dove OSM non lo mappa si usa la metà della corsia box lungo il rettilineo (approssimato);
// le varianti dei circuiti F1 usano quello del layout principale, già allineato al cronometraggio.
export const OSM_TRACKS: Record<string, OsmTrack> = {
  // Metà del giro è su strade pubbliche: la relazione "Circuit des 24 Heures du Mans" le collega e ha il traguardo
  "le-mans": {
    relation: 2126739,
    via: [[0.2430, 47.9145]], // Virage de Mulsanne
  },
  // Senza le due chicane delle Hunaudières: al loro posto il tratto dritto della D338
  "le-mans.mulsanne": {
    relation: 2126739,
    exclude: [34405892, 1358131505, 256130501],
    add: [159588886, 159588885],
    via: [[0.2430, 47.9145]],
  },
  // School: dopo la T1 taglia verso Bishop Bend
  "sebring.school": {
    area: { bbox: [27.44, -81.37, 27.47, -81.33] },
    exclude: [1041893718, 1041888710, 1041893719],
    via: [
      [-81.35268, 27.45012],
      [-81.3484, 27.4534], // raccordo verso Bishop Bend
    ],
  },
  // Classic: senza la chicane Dunlop, che il bypass salta
  "fuji.classic": {
    area: { bbox: [35.355, 138.91, 35.385, 138.945], name: "Fuji Speedway", add: [196123181] },
    via: [
      [138.92765, 35.37235],
      [138.92337, 35.365], // bypass della chicane
    ],
  },
  "bahrain.outer": {
    area: { bbox: [26.02, 50.5, 26.045, 50.525] },
    exclude: [187123422], // corsia box
    via: [
      [50.51045, 26.03059],
      [50.5186, 26.032], // Outer Circuit
    ],
  },
  "bahrain.endurance": {
    area: { bbox: [26.02, 50.5, 26.045, 50.525] },
    exclude: [187123422],
    via: [
      [50.51045, 26.03059],
      [50.5186, 26.032], // Outer Circuit
      [50.5174, 26.0309], // raccordo Endurance
      [50.5133, 26.0315], // tornante del misto
    ],
  },
  "bahrain.paddock": {
    area: { bbox: [26.02, 50.5, 26.045, 50.525] },
    exclude: [187123422],
    via: [
      [50.51045, 26.03059],
      [50.5131, 26.0359], // Paddock Layout
    ],
  },
  // National: dopo la T6 il raccordo "Short Course 1" porta alla T12
  "cota.national": {
    area: { bbox: [30.125, -97.645, 30.142, -97.625] },
    exclude: [514836373, 1382286273, 514845765, 1571489344, 1571489345, 1434351310],
    via: [
      [-97.64219, 30.13348],
      [-97.6345, 30.1343], // T4
      [-97.6331, 30.137], // Short Course 1
    ],
  },
  // Curva Grande: dritti dal rettifilo, senza la Variante del Rettifilo
  "monza.curva-grande": {
    area: { bbox: [45.605, 9.27, 45.64, 9.305] },
    // Sopraelevata, Junior, Pirelli e corsie box: tracciati staccati o paralleli
    exclude: [
      19982933, 19983025, 34404638, 34404709, 34404729, 34404730, 34405200, 38168747, 193475050, 231256008,
      231256009, 231262585, 725687994, 725687995, 1313097098, 1313098145, 1313098146, 1443867790, 1443867791,
    ],
    via: [
      [9.2808, 45.6163],
      [9.28198, 45.62533], // tratto dritto al posto della variante
      [9.28567, 45.62151], // Variante Ascari
    ],
  },
  // Short: dopo la T2 il raccordo taglia fino al tratto finale (3,69 km come i 3,701 del gioco; l'altro raccordo fa 7,9)
  "lusail.short": {
    area: { bbox: [25.478, 51.44, 25.5, 51.465] },
    // Corsie box, long lap MotoGP, kart
    exclude: [196193732, 1004121313, 1004121314, 1037707300, 1299064755, 1316259420, 1436426769],
    via: [
      [51.4509, 25.48708],
      [51.451, 25.4915], // raccordo
    ],
  },
  // International: il tracciato OSM omonimo (Abbey, The Loop, raccordo sull'Hangar Straight)
  "silverstone.international": {
    relation: 51162,
    start: [-1.0233, 52.0684],
    via: [
      [-1.0124, 52.0716], // The Loop
      [-1.0175, 52.0624], // Stowe
    ],
  },
  // National: Copse, Maggotts, Becketts, poi il raccordo verso Wellington Straight; traguardo sul rettilineo National
  "silverstone.national": {
    area: { bbox: [52.06, -1.035, 52.085, -1.005] },
    // Corsie box National e International, Stowe Circuit, Priory/Bridge (vecchio tracciato), area kart
    exclude: [
      169851260, 227310197, 227339144, 227339145, 227339146, 227838385, 227902927, 227912189, 259160214, 259160215,
      259160216, 259160218, 259160219, 892391587, 1430385980, 1526452833,
    ],
    via: [
      [-1.014, 52.0787],
      [-1.0096, 52.0736], // Maggotts
      [-1.0135, 52.0749], // Wellington Straight
      [-1.021, 52.0758], // Luffield
    ],
  },
  // Cittadino: strade normali, tenute insieme dalla relazione "Long Beach Grand Prix Course" (ruoli forward/backward).
  // Traguardo a metà del rettilineo su Shoreline Drive, tra il tornante e la svolta in Aquarium Way (approssimato)
  "long-beach": {
    relation: 18052024,
    start: [-118.18916, 33.76178],
    via: [[-118.19458, 33.76373]], // ingresso in Aquarium Way
  },
  "road-atlanta": {
    area: { bbox: [34.135, -83.83, 34.16, -83.8] },
    // Corsie box, varianti Club e Short Course
    exclude: [109915844, 1076890519, 396643996, 396644002, 109915840, 109915843],
    via: [
      [-83.81311, 34.14959],
      [-83.8158, 34.1425], // The Esses
      [-83.817, 34.1378], // anello in basso
    ],
  },
  sebring: {
    area: { bbox: [27.44, -81.37, 27.47, -81.33] },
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
    area: { bbox: [35.355, 138.91, 35.385, 138.945], name: "Fuji Speedway" },
    via: [
      [138.92765, 35.37235],
      [138.9238, 35.3655], // chicane Dunlop
    ],
  },
  // Road Course (3,56 miglia): tri-ovale, campo interno, sopraelevata 1-2, Le Mans Chicane sul rettilineo opposto
  daytona: {
    area: { bbox: [29.175, -81.08, 29.195, -81.06] },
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
    area: { bbox: [36.578, -121.76, 36.592, -121.745] },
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

// Overpass pubblico è spesso saturo: si riprova alternando i server, con attese crescenti.
// A volte risponde 200 con un errore al posto dei dati ("remark"): conta come fallimento
export async function overpass<T = { elements: OsmWay[] }>(query: string, attempts = 8): Promise<T> {
  let lastError = "";
  for (let attempt = 0; attempt < attempts; attempt++) {
    const server = OVERPASS_SERVERS[attempt % OVERPASS_SERVERS.length];
    try {
      const res = await fetch(server, {
        method: "POST",
        headers: { "User-Agent": USER_AGENT },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(150_000),
      });
      const text = (await res.text()).trimStart();
      const body = res.ok && text.startsWith("{") ? (JSON.parse(text) as { remark?: string }) : null;
      if (body && !body.remark?.includes("error")) return body as T;
      lastError = `${server}: ${res.status}${body?.remark ? ` ${body.remark.slice(0, 80)}` : ""}`;
    } catch (error) {
      lastError = `${server}: ${(error as Error).message}`;
    }
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 4000 * (attempt + 1)));
  }
  throw new Error(`Overpass non risponde (${lastError})`);
}

// Le varianti dello stesso circuito chiedono la stessa area: una richiesta sola
const areaCache = new Map<string, Promise<OsmWay[]>>();

function fetchArea(area: { bbox: [number, number, number, number]; name?: string; add?: number[] }): Promise<OsmWay[]> {
  const key = JSON.stringify(area);
  if (!areaCache.has(key)) areaCache.set(key, loadArea(area));
  return areaCache.get(key)!;
}

async function loadArea({ bbox, name, add = [] }: { bbox: [number, number, number, number]; name?: string; add?: number[] }) {
  const [s, w, n, e] = bbox;
  let ways: OsmWay[];
  try {
    const nameFilter = name ? `["name"="${name}"]` : "";
    const { elements } = await overpass(`[out:json][timeout:90];way["highway"="raceway"]${nameFilter}(${s},${w},${n},${e});out geom;`, 2);
    ways = elements.filter((el) => el.type === "way");
  } catch (error) {
    // Per riquadri di pochi km l'API principale di OSM risponde sempre (limite: 50.000 nodi)
    console.warn(`  Overpass non disponibile (${(error as Error).message}), uso l'API principale di OSM`);
    ways = (await fetchMap(bbox)).filter((way) => way.tags?.highway === "raceway" && (!name || way.tags.name === name));
  }
  return [...ways, ...(await Promise.all(add.map(fetchWay)))];
}

async function fetchMap([s, w, n, e]: [number, number, number, number]): Promise<OsmWay[]> {
  const url = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${w},${s},${e},${n}`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`OSM: errore ${res.status} da ${url}`);
  const { elements } = (await res.json()) as {
    elements: ({ type: "node"; id: number; lat: number; lon: number } | { type: "way" | "relation"; id: number; nodes?: number[]; tags?: Record<string, string> })[];
  };
  const nodes = new Map(elements.flatMap((el) => (el.type === "node" ? [[el.id, el] as const] : [])));
  return elements.flatMap((el): OsmWay[] => {
    if (el.type !== "way" || !el.nodes?.every((id) => nodes.has(id))) return [];
    return [{ type: "way", id: el.id, nodes: el.nodes, tags: el.tags, geometry: el.nodes.map((id) => nodes.get(id)!) }];
  });
}

// Layout che nei dati disponibili hanno lo stesso tracciato del principale (versioni WEC/ELMS dello stesso
// circuito, probabilmente diverse per box o traguardo): riusano il suo disegno. Chiave e valore sono asset
export const LAYOUT_ALIASES: Record<string, string> = {
  "spa.endurance": "spa",
  "spa.elms": "spa",
  "imola.elms": "imola",
  "portimao.elms": "portimao",
  "silverstone.wec": "silverstone",
};

export async function loadTrackLines(only: string[] = []): Promise<TrackLine[]> {
  const lines: TrackLine[] = [];
  for await (const line of trackLines(only)) lines.push(line);
  return lines;
}

// Un tracciato alla volta, appena pronto: se una fonte cade, quelli già fatti restano.
// only vuoto = tutti; altrimenti gli asset richiesti
export async function* trackLines(only: string[] = []): AsyncGenerator<TrackLine> {
  const wanted = (asset: string) => only.length === 0 || only.includes(asset);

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
    yield { asset: slug, coords, source: "Tracciato: bacinger/f1-circuits (MIT)", f1 };
  }

  for (const [asset, track] of Object.entries(OSM_TRACKS)) {
    if (!wanted(asset)) continue;
    let coords: LonLat[];
    if ("relation" in track) {
      const { ways, startFinish } = await fetchRelation(track.relation);
      const start = track.start ?? startFinish;
      if (!start) throw new Error(`${asset}: la relazione ${track.relation} non ha il nodo start-finish, serve start`);
      const added = await Promise.all((track.add ?? []).map(fetchWay));
      const lapWays = [...ways.filter((w) => !track.exclude?.includes(w.id)), ...added];
      coords = routeLoop(lapWays, [start, ...track.via]);
    } else {
      const ways = (await fetchArea(track.area)).filter((w) => !track.exclude?.includes(w.id));
      coords = routeLoop(ways, track.via);
    }
    yield { asset, coords, source: "Tracciato: © OpenStreetMap contributors (ODbL)" };
  }
}

async function fetchWay(id: number): Promise<OsmWay> {
  const url = `https://api.openstreetmap.org/api/0.6/way/${id}/full.json`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`Via OSM: errore ${res.status} da ${url}`);
  const { elements } = (await res.json()) as {
    elements: ({ type: "node"; id: number; lat: number; lon: number } | { type: "way"; id: number; nodes: number[]; tags?: Record<string, string> })[];
  };
  const nodes = new Map(elements.flatMap((e) => (e.type === "node" ? [[e.id, e] as const] : [])));
  const way = elements.find((e) => e.type === "way" && e.id === id) as { nodes: number[]; tags?: Record<string, string> };
  return { type: "way", id, nodes: way.nodes, tags: way.tags, geometry: way.nodes.map((n) => nodes.get(n)!) };
}

// Dall'API principale di OSM, che per una relazione sola è più affidabile di Overpass.
// Si tengono i tratti del giro (la corsia box ha ruolo pit_lane). Nelle relazioni di percorso i ruoli
// forward/backward dicono in che verso si percorre il tratto: su un cittadino conta più del senso unico stradale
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

  const direction: Record<string, string | undefined> = { forward: "yes", backward: "-1" };
  const lapWays = relation.members
    .filter((m) => m.type === "way" && (m.role === "" || m.role in direction))
    .map((m): OsmWay => {
      const w = ways.get(m.ref)!;
      const tags = m.role in direction ? { ...w.tags, oneway: direction[m.role]! } : w.tags;
      return { type: "way", id: w.id, nodes: w.nodes, tags, geometry: w.nodes.map((n) => nodes.get(n)!) };
    });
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

  // Ogni punto di passaggio diventa un nodo in più sul segmento più vicino: agganciarlo al nodo più vicino
  // sbaglia sui rettilinei, che hanno pochi nodi e spesso una corsia box o un'altra pista accanto
  const segments = [...links].flatMap(([from, list]) => list.map(({ to }) => [from, to] as const));
  const stops = via.map((p, i) => {
    let best = { from: 0, to: 0, t: 0, d: Infinity };
    for (const [from, to] of segments) {
      const [a, b] = [coord.get(from)!, coord.get(to)!];
      const k = Math.cos((p[1] * Math.PI) / 180);
      const [ax, ay, bx, by, px, py] = [a[0] * k, a[1], b[0] * k, b[1], p[0] * k, p[1]];
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-18;
      const t = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len2));
      const d = Math.hypot(ax + (bx - ax) * t - px, ay + (by - ay) * t - py);
      if (d < best.d) best = { from, to, t, d };
    }
    const [a, b] = [coord.get(best.from)!, coord.get(best.to)!];
    const id = -(i + 1);
    coord.set(id, [a[0] + (b[0] - a[0]) * best.t, a[1] + (b[1] - a[1]) * best.t]);
    link(best.from, id);
    link(id, best.to);
    // Sulle vie a doppio senso il segmento esiste anche al contrario
    if (links.get(best.to)?.some((l) => l.to === best.from)) {
      link(best.to, id);
      link(id, best.from);
    }
    return id;
  });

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
