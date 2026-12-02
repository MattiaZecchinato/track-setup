import type { cars, trackLayouts, tracks } from "./schema.js";

type SeedTrack = typeof tracks.$inferInsert & {
  layouts: Omit<typeof trackLayouts.$inferInsert, "trackId">[];
};

// Il wiki indica più layout per alcuni circuiti (es. Bahrain 4) ma non i nomi:
// per ora uno solo, gli altri si aggiungono quando li verifichiamo in gioco.
// Le lunghezze sono quelle reali del tracciato principale; null dove non ero sicuro della versione usata da LMU.
const main = (lengthM: number | null) => [{ slug: "main", name: "Principale", lengthM, isDefault: true }];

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

// Fonti: lemansultimate.wiki.gg (Car Classes, DLC) + notizie su Genesis GMR-001 (v1.3) e Adess AD25 (v1.3.3).
// dlcPack valorizzato solo dove le fonti concordavano; null = base, gratuita o da verificare.
export const CARS: (typeof cars.$inferInsert)[] = [
  { slug: "alpine-a424", manufacturer: "Alpine", model: "A424", class: "hypercar", dlcPack: "2024 Pack 2" },
  { slug: "aston-martin-valkyrie", manufacturer: "Aston Martin", model: "Valkyrie AMR LMH", class: "hypercar" },
  { slug: "bmw-m-hybrid-v8", manufacturer: "BMW", model: "M Hybrid V8", class: "hypercar" },
  { slug: "cadillac-v-series-r", manufacturer: "Cadillac", model: "V-Series.R", class: "hypercar" },
  { slug: "ferrari-499p", manufacturer: "Ferrari", model: "499P", class: "hypercar" },
  { slug: "genesis-gmr-001", manufacturer: "Genesis", model: "GMR-001", class: "hypercar" },
  { slug: "glickenhaus-007", manufacturer: "Glickenhaus", model: "007 LMH", class: "hypercar" },
  { slug: "isotta-fraschini-tipo-6", manufacturer: "Isotta Fraschini", model: "Tipo 6 Competizione", class: "hypercar", dlcPack: "2024 Pack 2" },
  { slug: "lamborghini-sc63", manufacturer: "Lamborghini", model: "SC63", class: "hypercar", dlcPack: "2024 Pack 1" },
  { slug: "peugeot-9x8", manufacturer: "Peugeot", model: "9X8", class: "hypercar" },
  { slug: "porsche-963", manufacturer: "Porsche", model: "963", class: "hypercar" },
  { slug: "toyota-gr010", manufacturer: "Toyota", model: "GR010 Hybrid", class: "hypercar" },
  { slug: "vanwall-680", manufacturer: "Vanwall", model: "Vandervell 680", class: "hypercar" },

  { slug: "oreca-07", manufacturer: "Oreca", model: "07 Gibson", class: "lmp2" },

  { slug: "ligier-js-p325", manufacturer: "Ligier", model: "JS P325", class: "lmp3", dlcPack: "ELMS Pack 1" },
  { slug: "ginetta-g61-lt-p325", manufacturer: "Ginetta", model: "G61-LT-P325 Evo", class: "lmp3", dlcPack: "ELMS Pack 2" },
  { slug: "duqueine-d09", manufacturer: "Duqueine", model: "D09", class: "lmp3", dlcPack: "ELMS Pack 3" },
  { slug: "adess-ad25", manufacturer: "Adess", model: "AD25", class: "lmp3" },

  { slug: "aston-martin-vantage-gt3", manufacturer: "Aston Martin", model: "Vantage AMR LMGT3", class: "lmgt3", dlcPack: "2024 Pack 4" },
  { slug: "bmw-m4-gt3", manufacturer: "BMW", model: "M4 LMGT3", class: "lmgt3", dlcPack: "2024 Pack 3" },
  { slug: "corvette-z06-gt3r", manufacturer: "Corvette", model: "Z06 LMGT3.R", class: "lmgt3", dlcPack: "2024 Pack 3" },
  { slug: "ferrari-296-gt3", manufacturer: "Ferrari", model: "296 LMGT3", class: "lmgt3", dlcPack: "2024 Pack 3" },
  { slug: "ford-mustang-gt3", manufacturer: "Ford", model: "Mustang LMGT3", class: "lmgt3" },
  { slug: "lamborghini-huracan-gt3", manufacturer: "Lamborghini", model: "Huracán LMGT3 Evo2", class: "lmgt3", dlcPack: "2024 Pack 5" },
  { slug: "lexus-rc-f-gt3", manufacturer: "Lexus", model: "RC F LMGT3", class: "lmgt3", dlcPack: "2024 Pack 5" },
  { slug: "mclaren-720s-gt3", manufacturer: "McLaren", model: "720S LMGT3 Evo", class: "lmgt3" },
  { slug: "mercedes-amg-gt3", manufacturer: "Mercedes-AMG", model: "LMGT3", class: "lmgt3" },
  { slug: "porsche-911-gt3-r", manufacturer: "Porsche", model: "911 GT3 R (992)", class: "lmgt3", dlcPack: "2024 Pack 4" },

  { slug: "aston-martin-vantage-gte", manufacturer: "Aston Martin", model: "Vantage AMR", class: "lmgte" },
  { slug: "corvette-c8r", manufacturer: "Chevrolet", model: "Corvette C8.R", class: "lmgte" },
  { slug: "ferrari-488-gte", manufacturer: "Ferrari", model: "488 GTE Evo", class: "lmgte" },
  { slug: "porsche-911-rsr", manufacturer: "Porsche", model: "911 RSR-19", class: "lmgte" },
];
