import { existsSync, watch } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { FastifyBaseLogger } from "fastify";
import { eq, isNotNull } from "drizzle-orm";
import { config } from "../config.js";
import { getDb } from "../db/index.js";
import { carVersions, cars, lapTimes, trackLayouts, users } from "../db/schema.js";
import { parseResults, type SessionResult } from "./lmuResults.js";

export const RESULTS_DIR = join(config.lmuDir, "UserData", "Log", "Results");
// Il gioco scrive il file in più passaggi: si legge solo quando ha smesso da un po'
const WATCH_DEBOUNCE_MS = 5000;
const INSERT_CHUNK = 500;

export type Unrecognized = { kind: "track" | "car"; label: string; laps: number };
export type UserImportSummary = { sessions: number; laps: number; newLaps: number; unrecognized: Unrecognized[] };
export type ImportRun = { finishedAt: Date; files: number; unreadable: string[]; byUser: Map<string, UserImportSummary> };

let log: FastifyBaseLogger | undefined;
let enabled = false;
let lastRun: ImportRun | null = null;
let running = false;
let queue: Promise<unknown> = Promise.resolve();
// Rileggere tutti i file a ogni giro costerebbe secondi: si riparsa solo quello che è cambiato
const parsed = new Map<string, { mtimeMs: number; size: number; result: SessionResult }>();

export const importState = () => ({ enabled, running, lastRun });

const normalize = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

async function readSessions(): Promise<{ sessions: SessionResult[]; unreadable: string[] }> {
  const names = (await readdir(RESULTS_DIR)).filter((name) => name.toLowerCase().endsWith(".xml"));
  const sessions: SessionResult[] = [];
  const unreadable: string[] = [];
  for (const name of names) {
    const path = join(RESULTS_DIR, name);
    try {
      const { mtimeMs, size } = await stat(path);
      const cached = parsed.get(name);
      if (cached && cached.mtimeMs === mtimeMs && cached.size === size) {
        sessions.push(cached.result);
        continue;
      }
      const result = parseResults(await readFile(path, "utf8"));
      parsed.set(name, { mtimeMs, size, result });
      sessions.push(result);
    } catch (err) {
      // Non va in cache: al prossimo giro si riprova (es. file ancora in scrittura)
      unreadable.push(name);
      log?.warn(err, `Risultati non leggibili: ${name}`);
    }
  }
  return { sessions, unreadable };
}

type CarCandidate = { id: number; series: string; year: number; fullName: string; model: string };

// Il nome nei risultati non sempre è "marca modello" come nel DB (es. "Chevrolet Corvette Z06 LMGT3.R" per la
// marca "Corvette"): vale anche un nome che finisce con il modello, purché nella stagione ci sia un solo candidato
function carMatcher(candidates: CarCandidate[]) {
  const cache = new Map<string, number | null>();
  return (series: string, year: number, carName: string) => {
    const key = `${series}|${year}|${carName}`;
    if (cache.has(key)) return cache.get(key)!;
    const name = normalize(carName);
    const season = candidates.filter((c) => c.series === series && c.year === year);
    const exact = season.filter((c) => c.fullName === name);
    const bySuffix = season.filter((c) => name === c.model || name.endsWith(` ${c.model}`));
    const match = exact.length === 1 ? exact[0] : exact.length === 0 && bySuffix.length === 1 ? bySuffix[0] : null;
    cache.set(key, match?.id ?? null);
    return match?.id ?? null;
  };
}

async function importAll(): Promise<ImportRun> {
  const db = getDb();
  const [{ sessions, unreadable }, accounts, layouts, versions] = await Promise.all([
    readSessions(),
    db.select({ id: users.id, driverName: users.lmuDriverName }).from(users).where(isNotNull(users.lmuDriverName)),
    db.select({ id: trackLayouts.id, name: trackLayouts.name }).from(trackLayouts),
    db
      .select({
        id: carVersions.id,
        series: carVersions.series,
        year: carVersions.year,
        versionModel: carVersions.model,
        manufacturer: cars.manufacturer,
        model: cars.model,
      })
      .from(carVersions)
      .innerJoin(cars, eq(cars.id, carVersions.carId)),
  ]);

  const userByDriver = new Map(accounts.map((a) => [normalize(a.driverName!), a.id]));
  const layoutByName = new Map(layouts.map((l) => [normalize(l.name), l.id]));
  const matchCar = carMatcher(
    versions.map((v) => {
      const model = normalize(v.versionModel ?? v.model);
      return { id: v.id, series: v.series, year: v.year, fullName: `${normalize(v.manufacturer)} ${model}`, model };
    }),
  );

  const byUser = new Map<string, UserImportSummary>();
  const summaryFor = (userId: string) => {
    const summary = byUser.get(userId) ?? { sessions: 0, laps: 0, newLaps: 0, unrecognized: [] };
    byUser.set(userId, summary);
    return summary;
  };
  const skip = (summary: UserImportSummary, kind: Unrecognized["kind"], label: string, laps: number) => {
    const existing = summary.unrecognized.find((u) => u.kind === kind && u.label === label);
    if (existing) existing.laps += laps;
    else summary.unrecognized.push({ kind, label, laps });
  };

  const rows: (typeof lapTimes.$inferInsert)[] = [];
  for (const session of sessions) {
    for (const driver of session.drivers) {
      const userId = userByDriver.get(normalize(driver.name));
      if (!userId) continue;
      const summary = summaryFor(userId);
      summary.sessions += 1;
      summary.laps += driver.laps.length;
      if (driver.laps.length === 0) continue;

      const layoutId = layoutByName.get(normalize(session.trackEvent));
      if (!layoutId) {
        skip(summary, "track", session.trackEvent, driver.laps.length);
        continue;
      }
      const carVersionId = matchCar(driver.series, driver.year, driver.carName);
      if (!carVersionId) {
        skip(summary, "car", `${driver.series.toUpperCase()} ${driver.year} · ${driver.carName}`, driver.laps.length);
        continue;
      }
      for (const lap of driver.laps) {
        rows.push({
          userId,
          layoutId,
          carVersionId,
          lapNumber: lap.number,
          lapTimeMs: lap.timeMs,
          sector1Ms: lap.sectorsMs?.[0],
          sector2Ms: lap.sectorsMs?.[1],
          sector3Ms: lap.sectorsMs?.[2],
          topSpeedKph: lap.topSpeedKph,
          tyreCompound: lap.tyreCompound,
          // Nei risultati non c'è il meteo: le gomme da bagnato sono l'unico indizio
          condition: lap.tyreCompound?.toLowerCase().includes("wet") ? "wet" : "dry",
          sessionType: session.sessionType,
          source: "import",
          gameVersion: session.gameVersion,
          recordedAt: lap.endedAt,
        });
      }
    }
  }

  // Si rimanda tutto a ogni giro: i giri già presenti li scarta il vincolo unico, così un file letto
  // prima che l'account avesse il nome pilota viene recuperato senza tenere uno stato per file
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    const inserted = await db
      .insert(lapTimes)
      .values(rows.slice(i, i + INSERT_CHUNK))
      .onConflictDoNothing()
      .returning({ userId: lapTimes.userId });
    for (const { userId } of inserted) summaryFor(userId!).newLaps += 1;
  }

  return { finishedAt: new Date(), files: sessions.length + unreadable.length, unreadable, byUser };
}

// Un import alla volta: le richieste che arrivano nel frattempo partono dopo, con i file aggiornati
export function runImport(): Promise<ImportRun> {
  const run = queue.then(async () => {
    running = true;
    try {
      lastRun = await importAll();
      const newLaps = [...lastRun.byUser.values()].reduce((sum, s) => sum + s.newLaps, 0);
      if (newLaps > 0) console.log(`Import tempi: ${newLaps} giri nuovi da ${lastRun.files} file`);
      return lastRun;
    } finally {
      running = false;
    }
  });
  queue = run.catch(() => undefined);
  return run;
}

const runLogged = () => runImport().catch((err) => log?.error(err, "Import dei tempi fallito"));

// Per chi cambia qualcosa che decide quali giri sono suoi (es. il nome pilota): non aspetta la fine
export function requestImport(): void {
  if (enabled) void runLogged();
}

export function startLapImport(logger: FastifyBaseLogger): void {
  log = logger;
  if (!existsSync(RESULTS_DIR)) {
    logger.warn(`Cartella dei risultati di LMU non trovata (${RESULTS_DIR}): import dei tempi spento. Imposta LMU_DIR nel .env`);
    return;
  }
  enabled = true;
  void runLogged();

  let timer: NodeJS.Timeout | undefined;
  const watcher = watch(RESULTS_DIR, (_event, fileName) => {
    if (!fileName?.toLowerCase().endsWith(".xml")) return;
    clearTimeout(timer);
    timer = setTimeout(runLogged, WATCH_DEBOUNCE_MS);
  });
  watcher.on("error", (err) => logger.error(err, "Controllo della cartella dei risultati interrotto"));
}
