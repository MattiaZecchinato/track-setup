import type { carVersions, cars, trackLayouts, tracks } from "./schema.js";

type SeedTrack = typeof tracks.$inferInsert & {
  layouts: Omit<typeof trackLayouts.$inferInsert, "trackId">[];
};

// Le auto stanno in carsData.ts, generato dal gioco (npm run cars:sync); livery serve solo per la foto
export type SeedCar = typeof cars.$inferInsert & {
  versions: (Omit<typeof carVersions.$inferInsert, "carId"> & { livery: string })[];
};

// Il wiki indica più layout per alcuni circuiti (es. Bahrain 4) ma non i nomi:
// per ora uno solo, gli altri si aggiungono quando li verifichiamo in gioco.
// Le lunghezze sono quelle reali del tracciato principale; null dove non ero sicuro della versione usata da LMU.
// Settori a terzi come segnaposto: quando si misurano in gioco si mettono i metri veri e sectorsVerified: true
const sectorThirds = (lengthM: number | null) =>
  lengthM == null ? {} : { sector1EndM: Math.round(lengthM / 3), sector2EndM: Math.round((lengthM * 2) / 3) };
const main = (lengthM: number | null) => [
  { slug: "main", name: "Principale", lengthM, isDefault: true, ...sectorThirds(lengthM) },
];

// Fonte: lemansultimate.wiki.gg (pagine DLC e List of tracks, aggiornate a settembre 2026)
export const TRACKS: SeedTrack[] = [
  { slug: "le-mans", name: "Circuit de la Sarthe", country: "FR", layouts: main(13626) },
  { slug: "spa", name: "Circuit de Spa-Francorchamps", country: "BE", layouts: main(7004) },
  { slug: "monza", name: "Autodromo Nazionale di Monza", country: "IT", layouts: main(5793) },
  { slug: "sebring", name: "Sebring International Raceway", country: "US", layouts: main(6019) },
  { slug: "portimao", name: "Algarve International Circuit", country: "PT", layouts: main(null) },
  { slug: "fuji", name: "Fuji Speedway", country: "JP", layouts: main(4563) },
  { slug: "bahrain", name: "Bahrain International Circuit", country: "BH", layouts: main(5412) },
  { slug: "imola", name: "Autodromo Enzo e Dino Ferrari", country: "IT", dlcPack: "2024 Pack 1", layouts: main(4909) },
  { slug: "cota", name: "Circuit of the Americas", country: "US", dlcPack: "2024 Pack 2", layouts: main(5513) },
  { slug: "interlagos", name: "Autódromo José Carlos Pace", country: "BR", dlcPack: "2024 Pack 3", layouts: main(4309) },
  { slug: "lusail", name: "Lusail International Circuit", country: "QA", dlcPack: "2024 Pack 5", layouts: main(null) },
  { slug: "silverstone", name: "Silverstone Circuit", country: "GB", dlcPack: "ELMS Pack 1", layouts: main(5891) },
  { slug: "paul-ricard", name: "Circuit Paul Ricard", country: "FR", dlcPack: "ELMS Pack 2", layouts: main(null) },
  { slug: "barcelona", name: "Circuit de Barcelona-Catalunya", country: "ES", dlcPack: "ELMS Pack 3", layouts: main(null) },
  { slug: "daytona", name: "Daytona International Speedway", country: "US", dlcPack: "US Track Pack 1", layouts: main(5729) },
  { slug: "laguna-seca", name: "WeatherTech Raceway Laguna Seca", country: "US", dlcPack: "US Track Pack 1", layouts: main(3602) },
];
