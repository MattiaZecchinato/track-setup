import type { carVersions, cars, trackLayouts, tracks } from "./schema.js";

type SeedTrack = typeof tracks.$inferInsert & {
  layouts: Omit<typeof trackLayouts.$inferInsert, "trackId">[];
};

// Le auto stanno in carsData.ts, generato dal gioco (npm run cars:sync); livery serve solo per la foto
export type SeedCar = typeof cars.$inferInsert & {
  versions: (Omit<typeof carVersions.$inferInsert, "carId"> & { livery: string })[];
};

// Layout, nomi e lunghezze come li mostra il gioco (API locale, /rest/sessions/getTracksAll).
// Per Monza Curva Grande, Le Mans Mulsanne e Spa Endurance il gioco riporta la lunghezza del layout principale.
// Settori a terzi come segnaposto: quando si misurano in gioco si mettono i metri veri e sectorsVerified: true
const sectorThirds = (lengthM: number | null) =>
  lengthM == null ? {} : { sector1EndM: Math.round(lengthM / 3), sector2EndM: Math.round((lengthM * 2) / 3) };
// "main" è il layout principale: lo slug resta quello perché curve, setup e tempi esistenti puntano lì.
// Gli altri slug compongono il nome dei file del tracciato: web/public/tracks/<circuito>.<slug>.svg
const layout = (slug: string, name: string, lengthM: number | null) => ({
  slug,
  name,
  lengthM,
  isDefault: slug === "main",
  ...sectorThirds(lengthM),
});

export const TRACKS: SeedTrack[] = [
  {
    slug: "le-mans",
    name: "Circuit de la Sarthe",
    country: "FR",
    layouts: [layout("main", "24 Heures du Mans", 13626), layout("mulsanne", "Circuit de la Sarthe Mulsanne", 13626)],
  },
  {
    slug: "spa",
    name: "Circuit de Spa-Francorchamps",
    country: "BE",
    layouts: [
      layout("main", "6 Hours of Spa-Francorchamps", 7004),
      layout("elms", "4 Hours of Spa-Francorchamps", 7004),
      layout("endurance", "Circuit de Spa-Francorchamps Endurance", 7004),
    ],
  },
  {
    slug: "monza",
    name: "Autodromo Nazionale di Monza",
    country: "IT",
    layouts: [layout("main", "6 Hours of Monza", 5793), layout("curva-grande", "Monza Curva Grande Circuit", 5793)],
  },
  {
    slug: "sebring",
    name: "Sebring International Raceway",
    country: "US",
    layouts: [layout("main", "1000 Miles of Sebring", 6019), layout("school", "Sebring School Circuit", 3219)],
  },
  {
    slug: "portimao",
    name: "Algarve International Circuit",
    country: "PT",
    layouts: [layout("main", "6 Hours of Portimao", 4653), layout("elms", "4 Hours of Portimao", 4653)],
  },
  {
    slug: "fuji",
    name: "Fuji Speedway",
    country: "JP",
    layouts: [layout("main", "6 Hours of Fuji", 4563), layout("classic", "Fuji Speedway Classic", 4526)],
  },
  {
    slug: "bahrain",
    name: "Bahrain International Circuit",
    country: "BH",
    layouts: [
      layout("main", "8 Hours of Bahrain", 5412),
      layout("endurance", "Bahrain Endurance Circuit", 6299),
      layout("outer", "Bahrain Outer Circuit", 3543),
      layout("paddock", "Bahrain Paddock Circuit", 3705),
    ],
  },
  {
    slug: "imola",
    name: "Autodromo Enzo e Dino Ferrari",
    country: "IT",
    dlcPack: "2024 Pack 1",
    layouts: [layout("main", "6 Hours of Imola", 4909), layout("elms", "4 Hours of Imola", 4909)],
  },
  {
    slug: "cota",
    name: "Circuit of the Americas",
    country: "US",
    dlcPack: "2024 Pack 2",
    layouts: [layout("main", "Lone Star Le Mans", 5513), layout("national", "COTA National Circuit", 3702)],
  },
  {
    slug: "interlagos",
    name: "Autódromo José Carlos Pace",
    country: "BR",
    dlcPack: "2024 Pack 3",
    layouts: [layout("main", "Rolex 6 Hours Of Sao Paulo", 4309)],
  },
  {
    slug: "lusail",
    name: "Lusail International Circuit",
    country: "QA",
    dlcPack: "2024 Pack 5",
    layouts: [layout("main", "Qatar 1812KM", 5400), layout("short", "Lusail Short Circuit", 3701)],
  },
  {
    slug: "silverstone",
    name: "Silverstone Circuit",
    country: "GB",
    dlcPack: "ELMS Pack 1",
    layouts: [
      layout("main", "Silverstone Grand Prix Circuit - ELMS", 5890),
      layout("wec", "Silverstone Grand Prix Circuit - WEC", 5890),
      layout("international", "Silverstone International Circuit", 2979),
      layout("national", "Silverstone National Circuit", 2639),
    ],
  },
  {
    slug: "paul-ricard",
    name: "Circuit Paul Ricard",
    country: "FR",
    dlcPack: "ELMS Pack 2",
    layouts: [
      layout("main", "Paul Ricard - ELMS", 5842),
      layout("1a", "Paul Ricard - 1A", 5752),
      layout("1a-v2", "Paul Ricard - 1A-V2", 5842),
      layout("1a-v2-short", "Paul Ricard - 1A-V2-Short", 5227),
      layout("3a", "Paul Ricard - 3A", 3793),
    ],
  },
  {
    slug: "barcelona",
    name: "Circuit de Barcelona-Catalunya",
    country: "ES",
    dlcPack: "ELMS Pack 3",
    layouts: [layout("main", "4 Hours of Barcelona", 4657)],
  },
  {
    slug: "daytona",
    name: "Daytona International Speedway",
    country: "US",
    dlcPack: "US Track Pack 1",
    layouts: [layout("main", "Daytona International Speedway Road Course", 5729)],
  },
  {
    slug: "laguna-seca",
    name: "WeatherTech Raceway Laguna Seca",
    country: "US",
    dlcPack: "US Track Pack 1",
    layouts: [layout("main", "WeatherTech Raceway Laguna Seca", 3602)],
  },
  {
    slug: "road-atlanta",
    name: "Michelin Raceway Road Atlanta",
    country: "US",
    dlcPack: "US Track Pack 2",
    layouts: [layout("main", "Michelin Raceway Road Atlanta", 4088)],
  },
  {
    slug: "long-beach",
    name: "Streets of Long Beach",
    country: "US",
    dlcPack: "US Track Pack 2",
    layouts: [layout("main", "Grand Prix of Long Beach", 3167)],
  },
];
