import { XMLParser } from "fast-xml-parser";

// Lettura dei file che LMU scrive a fine sessione in UserData/Log/Results (formato di rFactor 2)

export type ResultSessionType = "practice" | "qualifying" | "race";

export type ResultLap = {
  number: number;
  timeMs: number;
  sectorsMs: [number, number, number] | null;
  topSpeedKph: number | null;
  tyreCompound: string | null;
  endedAt: Date;
};

export type ResultDriver = {
  name: string;
  // Dalla Category del gioco, es. "WEC 2026, GT3, Chevrolet Corvette Z06 LMGT3.R"
  series: string;
  year: number;
  carName: string;
  laps: ResultLap[];
};

export type SessionResult = {
  trackEvent: string;
  gameVersion: string | null;
  sessionType: ResultSessionType;
  drivers: ResultDriver[];
};

type XmlNode = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  // Valori come stringhe: "--.----" (giro senza tempo) va riconosciuto, non trasformato
  parseTagValue: false,
  parseAttributeValue: false,
  isArray: (name) => name === "Driver" || name === "Lap",
});

const SESSION_ELEMENTS: [RegExp, ResultSessionType][] = [
  [/^Practice\d*$/, "practice"],
  [/^Warmup$/, "practice"],
  [/^Qualify\d*$/, "qualifying"],
  [/^Race\d*$/, "race"],
];

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

// Il gioco scrive "--.----" quando il giro non ha un tempo valido (uscita dai box, pista tagliata)
const seconds = (value: unknown) => {
  const raw = text(value);
  if (!/^\d/.test(raw)) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const toMs = (value: number) => Math.round(value * 1000);

// "0,Medium" → "Medium"; N/A quando il gioco non lo sa
const compoundName = (value: unknown) => {
  const name = text(value).split(",").slice(1).join(",").trim();
  return name && name !== "N/A" ? name : null;
};

function parseLap(lap: unknown, sessionStart: number): ResultLap | null {
  if (typeof lap !== "object" || lap === null) return null;
  const node = lap as XmlNode;
  const time = seconds(node["#text"]);
  const number = Number(node.num);
  if (time == null || !Number.isInteger(number)) return null;

  const sectors = [seconds(node.s1), seconds(node.s2), seconds(node.s3)];
  const front = compoundName(node.fcompound);
  const rear = compoundName(node.rcompound);
  const elapsed = seconds(node.et);
  return {
    number,
    timeMs: toMs(time),
    sectorsMs: sectors.every((s) => s != null) ? (sectors.map((s) => toMs(s!)) as [number, number, number]) : null,
    topSpeedKph: seconds(node.topspeed),
    tyreCompound: front && rear && front !== rear ? `${front}/${rear}` : (front ?? rear),
    endedAt: new Date((sessionStart + (elapsed ?? 0)) * 1000),
  };
}

function parseDriver(driver: XmlNode, sessionStart: number): ResultDriver | null {
  // Solo piloti umani: un account con il nome di un pilota dell'IA non deve prendersi i suoi giri
  if (text(driver.isPlayer) !== "1") return null;
  const parts = text(driver.Category).split(",").map((part) => part.trim());
  const [seriesName, yearText] = (parts[0] ?? "").split(" ");
  const year = Number(yearText);
  const carName = parts.length >= 3 ? parts.at(-1)! : text(driver.CarType);
  if (!seriesName || !Number.isInteger(year) || !carName) return null;

  const laps = ((driver.Lap as unknown[] | undefined) ?? [])
    .map((lap) => parseLap(lap, sessionStart))
    .filter((lap) => lap !== null);
  return { name: text(driver.Name), series: seriesName.toLowerCase(), year, carName, laps };
}

export function parseResults(xml: string): SessionResult {
  const results = (parser.parse(xml) as { rFactorXML?: { RaceResults?: XmlNode } }).rFactorXML?.RaceResults;
  if (!results) throw new Error("Non è un file di risultati di LMU");

  const sessionKey = Object.keys(results).find((key) => SESSION_ELEMENTS.some(([pattern]) => pattern.test(key)));
  if (!sessionKey) throw new Error("Nessuna sessione nel file");
  const session = results[sessionKey] as XmlNode;
  const sessionType = SESSION_ELEMENTS.find(([pattern]) => pattern.test(sessionKey))![1];
  const sessionStart = Number(text(session.DateTime));
  if (!Number.isFinite(sessionStart)) throw new Error("Orario della sessione mancante");

  const drivers = ((session.Driver as XmlNode[] | undefined) ?? [])
    .map((driver) => parseDriver(driver, sessionStart))
    .filter((driver) => driver !== null);
  return { trackEvent: text(results.TrackEvent), gameVersion: text(results.GameVersion) || null, sessionType, drivers };
}
