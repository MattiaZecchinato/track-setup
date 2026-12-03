import { mkdir, open, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import type { SeedCar } from "../db/seedData.js";

// L'elenco ufficiale lo dà il gioco: con LMU aperto (basta il menu principale) l'interfaccia espone un'API locale.
// Le foto sono i render del menu dentro Bin/UI.zip: stessa inquadratura per tutte, sfondo trasparente
const LMU_API = "http://127.0.0.1:6397/rest/race/car";
const LMU_DIR = process.env.LMU_DIR ?? "C:/Program Files (x86)/Steam/steamapps/common/Le Mans Ultimate";
const DATA_FILE = fileURLToPath(new URL("../db/carsData.ts", import.meta.url));
const IMAGE_OUT_DIR = fileURLToPath(new URL("../../../web/public/cars/", import.meta.url));
// Cartella a 1000×400: FrontLarge (2000×800) pesa il triplo e nelle pagine non serve
const IMAGE_DIR = "start/images/cars/";

// Cartella del veicolo nel gioco → modello. Più cartelle possono essere lo stesso modello se non si sovrappongono
// nelle stagioni (Oreca 07 Le Mans/ELMS). Gli slug restano quelli già nel DB; una cartella nuova va aggiunta qui
const MODELS: Record<string, string> = {
  Alpine_A424_2024: "alpine-a424",
  Aston_Martin_Valkyrie_2025: "aston-martin-valkyrie",
  BMW_M_Hybrid_V8_2023: "bmw-m-hybrid-v8",
  "Cadillac_V-lmdh_2023": "cadillac-v-series-r",
  Ferrari_499P_2023: "ferrari-499p",
  Genesis_GMR001_2026: "genesis-gmr-001",
  SGC_007_2023: "glickenhaus-007",
  Isotta_Tipo6_2024: "isotta-fraschini-tipo-6",
  Lamborghini_SC63_2024: "lamborghini-sc63",
  // Nel WEC 2024 il gioco ha entrambe con lo stesso nome: sono due auto, come sul sito ufficiale
  Peugeot_9x8_2023: "peugeot-9x8",
  Peugeot_9x8_2024: "peugeot-9x8-2024",
  Porsche_963_2023: "porsche-963",
  Toyota_GR10_2023: "toyota-gr010",
  Vandervell_680_2023: "vanwall-680",
  Oreca_07_LM_2023: "oreca-07",
  Oreca_07_ELMS_2023: "oreca-07",
  Ligier_JSP325_2025: "ligier-js-p325",
  Ginetta_G61Evo_2025: "ginetta-g61-lt-p325",
  Duqueine_D09LMP3_2026: "duqueine-d09",
  ADESS_AD25_2026: "adess-ad25",
  Vantage_AMR_GT3Evo_2024: "aston-martin-vantage-gt3",
  BMW_M4_LMGT3_2023: "bmw-m4-gt3",
  Corvette_Z06GT3R_2023: "corvette-z06-gt3r",
  Ferrari_296GT3_2023: "ferrari-296-gt3",
  Ford_Mustang_GT3_2024: "ford-mustang-gt3",
  Lamborghini_Huracan_GT3_2024: "lamborghini-huracan-gt3",
  LexusRCF_GT3_2024: "lexus-rc-f-gt3",
  McLaren_720sGT3Evo_2023: "mclaren-720s-gt3",
  Mercedes_AMGGT3Evo_2025: "mercedes-amg-gt3",
  "911GT3R_2024": "porsche-911-gt3-r",
  Aston_Martin_Vantage_AMR_2023: "aston-martin-vantage-gte",
  Chevrolet_C8R_LM_2023: "corvette-c8r",
  Ferrari_488GTE_LM_2023: "ferrari-488-gte",
  "Porsche_911RSR-19_2023": "porsche-911-rsr",
};
// Il gioco dà lo stesso nome a modelli diversi: qui il nome del sito ufficiale per distinguerli
const MODEL_NAMES: Record<string, string> = {
  "peugeot-9x8": "9X8",
  "peugeot-9x8-2024": "9X8 2024",
};
// Nel gioco ma non da campionato: safety car e McLaren dell'evento G-Challenge
const IGNORED = new Set(["992S_PC_2023", "McLaren_720sGChallenge_2026"]);

const CLASSES: Record<string, SeedCar["class"]> = {
  Hypercar: "hypercar",
  LMP2: "lmp2",
  LMP2_ELMS: "lmp2",
  LMP3: "lmp3",
  GTE: "lmgte",
  GT3: "lmgt3",
};

// Nomi da Steam (store.steampowered.com/api/appdetails), senza il prefisso "Le Mans Ultimate - "
const DLC_PACKS: Record<number, string> = {
  2973280: "BMW M Hybrid V8",
  3307210: "McLaren 720S LMGT3 Evo",
  2973290: "2024 Pack 1",
  3151390: "2024 Pack 2",
  3260810: "2024 Pack 3",
  3260820: "2024 Pack 4",
  3511300: "2024 Pack 5",
  3954000: "ELMS Pack 1",
  3954010: "ELMS Pack 2",
  3954020: "ELMS Pack 3",
};

// Solo i campi usati; il gioco restituisce una voce per livrea. dlcappID 0 = gioco base
type LmuCar = { vehFile: string; fullPathTree: string; manufacturer: string; dlcappID: number };

type Version = SeedCar["versions"][number] & { slug: string; manufacturer: string; gameModel: string; carClass: SeedCar["class"] };

async function fetchGameCars(): Promise<LmuCar[]> {
  const res = await fetch(LMU_API).catch(() => {
    throw new Error(`Gioco non raggiungibile su ${LMU_API}: apri Le Mans Ultimate (basta il menu principale) e rilancia`);
  });
  if (!res.ok) throw new Error(`Errore ${res.status} da ${LMU_API}`);
  return (await res.json()) as LmuCar[];
}

// fullPathTree: "WEC 2024, GT3, Chevrolet Corvette Z06 LMGT3.R"; il modello è il nome dopo la marca
function parsePath({ fullPathTree, manufacturer }: LmuCar) {
  const parts = fullPathTree.split(",").map((part) => part.trim());
  const [seriesName, yearText] = parts[0].split(" ");
  const name = parts.at(-1) ?? "";
  const at = name.indexOf(manufacturer);
  return {
    series: seriesName.toLowerCase(),
    year: Number(yearText),
    className: parts[1],
    manufacturer,
    model: at < 0 ? name : name.slice(at + manufacturer.length).trim(),
  };
}

// vehFile: "…\Installed\Vehicles\<cartella>\<versione file>\<livrea>.VEH"
function parseVehFile(vehFile: string) {
  const parts = vehFile.split(/[\\/]/);
  const folder = parts[parts.findIndex((part) => part.toLowerCase() === "vehicles") + 1];
  const livery = parts.at(-1)!.replace(/\.veh$/i, "");
  return { folder, livery };
}

// Le livree 397_ sono quelle "di casa" dello studio: meglio un team vero, e tra i team il numero più basso
function pickLivery(liveries: string[]): string {
  const rank = (livery: string) => [livery.startsWith("397_") ? 1 : 0, Number.parseInt(livery, 10) || 999, livery] as const;
  return [...liveries].sort((a, b) => {
    const [ra, rb] = [rank(a), rank(b)];
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2].localeCompare(rb[2]);
  })[0];
}

const compareSeasons = (a: Version, b: Version) => b.year - a.year || (a.series === "wec" ? -1 : 1);

function buildCars(gameCars: LmuCar[]): SeedCar[] {
  const versions = new Map<string, Version & { liveries: string[]; folders: Set<string> }>();
  const unknownFolders = new Set<string>();
  const unknownDlc = new Set<number>();

  for (const gameCar of gameCars) {
    const { folder, livery } = parseVehFile(gameCar.vehFile);
    if (IGNORED.has(folder)) continue;
    const slug = MODELS[folder];
    if (!slug) {
      unknownFolders.add(folder);
      continue;
    }
    const path = parsePath(gameCar);
    if (path.series !== "wec" && path.series !== "elms") continue;
    const carClass = CLASSES[path.className];
    if (!carClass) throw new Error(`${livery}: classe "${path.className}" sconosciuta (${gameCar.fullPathTree})`);
    if (gameCar.dlcappID && !DLC_PACKS[gameCar.dlcappID]) unknownDlc.add(gameCar.dlcappID);

    const key = `${slug}|${path.series}|${path.year}`;
    const version = versions.get(key) ?? {
      slug,
      series: path.series,
      year: path.year,
      manufacturer: path.manufacturer,
      gameModel: path.model,
      carClass,
      model: null,
      dlcPack: gameCar.dlcappID ? (DLC_PACKS[gameCar.dlcappID] ?? `DLC ${gameCar.dlcappID}`) : null,
      livery: "",
      liveries: [],
      folders: new Set<string>(),
    };
    version.liveries.push(livery);
    version.folders.add(folder);
    versions.set(key, version);
  }

  for (const folder of unknownFolders) console.warn(`? cartella ${folder} non in MODELS: auto nuova? Aggiungila e rilancia`);
  for (const id of unknownDlc) console.warn(`? DLC ${id} non in DLC_PACKS: aggiungi il nome da Steam`);
  for (const version of versions.values()) {
    if (version.folders.size > 1) {
      console.warn(`? ${version.slug} ${version.series} ${version.year}: livree da più cartelle (${[...version.folders].join(", ")})`);
    }
  }

  const bySlug = new Map<string, Version[]>();
  for (const { liveries, folders: _folders, ...version } of versions.values()) {
    version.livery = pickLivery(liveries);
    bySlug.set(version.slug, [...(bySlug.get(version.slug) ?? []), version]);
  }

  // Nome e classe del modello dalla stagione più recente; le stagioni con un nome diverso lo tengono come variante
  return [...bySlug.entries()].map(([slug, list]) => {
    const sorted = [...list].sort(compareSeasons);
    const latest = sorted[0];
    return {
      slug,
      manufacturer: latest.manufacturer,
      model: MODEL_NAMES[slug] ?? latest.gameModel,
      class: latest.carClass,
      versions: sorted.map((v) => ({
        series: v.series,
        year: v.year,
        model: v.gameModel === latest.gameModel ? null : v.gameModel,
        dlcPack: v.dlcPack,
        livery: v.livery,
      })),
    };
  });
}

const EOCD_SIGNATURE = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
const CENTRAL_ENTRY_SIGNATURE = 0x02014b50;

// UI.zip pesa più di un GB: si leggono solo la directory centrale e le voci richieste
async function readZipEntries(zipPath: string, names: Set<string>): Promise<Map<string, Buffer>> {
  const file = await open(zipPath, "r");
  try {
    const { size } = await file.stat();
    const read = async (position: number, length: number) => {
      const buffer = Buffer.alloc(length);
      await file.read(buffer, 0, length, position);
      return buffer;
    };

    // Il record di chiusura sta negli ultimi 22 byte, più un commento opzionale fino a 64 KB
    const tailLength = Math.min(size, 22 + 0xffff);
    const tail = await read(size - tailLength, tailLength);
    const eocd = tail.lastIndexOf(EOCD_SIGNATURE);
    if (eocd < 0) throw new Error(`${zipPath}: fine dello zip non trovata`);
    const directory = await read(tail.readUInt32LE(eocd + 16), tail.readUInt32LE(eocd + 12));

    const entries = new Map<string, Buffer>();
    for (let p = 0; p < directory.length && directory.readUInt32LE(p) === CENTRAL_ENTRY_SIGNATURE; ) {
      const method = directory.readUInt16LE(p + 10);
      const compressedSize = directory.readUInt32LE(p + 20);
      const nameLength = directory.readUInt16LE(p + 28);
      // UI.zip è creato su Windows: i percorsi interni usano il backslash
      const name = directory.toString("utf8", p + 46, p + 46 + nameLength).replaceAll("\\", "/");

      if (names.has(name)) {
        if (method !== 0 && method !== 8) throw new Error(`${name}: compressione ${method} non supportata`);
        const localOffset = directory.readUInt32LE(p + 42);
        const local = await read(localOffset, 30);
        const data = await read(localOffset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28), compressedSize);
        entries.set(name, method === 8 ? inflateRawSync(data) : data);
      }
      p += 46 + nameLength + directory.readUInt16LE(p + 30) + directory.readUInt16LE(p + 32);
    }
    return entries;
  } finally {
    await file.close();
  }
}

const cars = buildCars(await fetchGameCars());
const versionCount = cars.reduce((sum, car) => sum + car.versions.length, 0);

await writeFile(
  DATA_FILE,
  [
    "// Generato da npm run cars:sync con LMU aperto: rilanciarlo sovrascrive le modifiche fatte a mano.",
    "// Elenco dall'API locale del gioco; livery = livrea usata per la foto (render del menu, Bin/UI.zip).",
    'import type { SeedCar } from "./seedData.js";',
    "",
    `export const CARS: SeedCar[] = ${JSON.stringify(cars, null, 2)};`,
    "",
  ].join("\n"),
);
console.log(`Scritto ${DATA_FILE}: ${cars.length} modelli, ${versionCount} versioni`);

const entryName = (livery: string) => `${IMAGE_DIR}${livery}_frontAngle.webp`;
const imageName = (slug: string, version: SeedCar["versions"][number]) => `${slug}-${version.series}-${version.year}.webp`;
const images = await readZipEntries(
  `${LMU_DIR}/Bin/UI.zip`,
  new Set(cars.flatMap((car) => car.versions.map((v) => entryName(v.livery)))),
);

await mkdir(IMAGE_OUT_DIR, { recursive: true });
const written = new Set<string>();
for (const car of cars) {
  for (const version of car.versions) {
    const image = images.get(entryName(version.livery));
    if (!image) {
      console.warn(`✗ ${car.slug} ${version.series} ${version.year}: render di ${version.livery} non trovato in UI.zip`);
      process.exitCode = 1;
      continue;
    }
    await writeFile(`${IMAGE_OUT_DIR}${imageName(car.slug, version)}`, image);
    written.add(imageName(car.slug, version));
  }
}
// La cartella è tutta generata: via le foto di versioni che il gioco non ha più
for (const file of await readdir(IMAGE_OUT_DIR)) {
  if (file.endsWith(".webp") && !written.has(file)) await rm(`${IMAGE_OUT_DIR}${file}`);
}
console.log(`Foto: ${written.size} in ${IMAGE_OUT_DIR}`);
