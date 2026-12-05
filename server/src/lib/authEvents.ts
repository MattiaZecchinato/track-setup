import { hostname } from "node:os";
import type { FastifyRequest } from "fastify";
import { getDb } from "../db/index.js";
import { authEvents } from "../db/schema.js";

type AuthEvent = Pick<typeof authEvents.$inferInsert, "type" | "userId" | "sessionId" | "email">;

// Il server gira sul PC di chi usa il sito: il nome del PC dice da dove, più dell'IP che in locale è sempre 127.0.0.1
const HOST = hostname();

export function requestOrigin(req: FastifyRequest) {
  return {
    // Un IPv4 arrivato su socket IPv6 si presenta come "::ffff:127.0.0.1"
    ip: req.ip.replace(/^::ffff:/, ""),
    userAgent: req.headers["user-agent"]?.slice(0, 500) ?? null,
    host: HOST,
  };
}

export async function recordAuthEvents(req: FastifyRequest, events: AuthEvent[]): Promise<void> {
  if (events.length === 0) return;
  const origin = requestOrigin(req);
  await getDb()
    .insert(authEvents)
    .values(events.map((event) => ({ ...event, ...origin })));
}

export const recordAuthEvent = (req: FastifyRequest, event: AuthEvent) => recordAuthEvents(req, [event]);

// L'ordine conta: Edge e Opera dichiarano anche Chrome, Chrome dichiara anche Safari, Android dichiara Linux,
// gli iPad dichiarano Mac OS X
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/Windows/, "Windows"],
  [/Android/, "Android"],
  [/iPhone|iPad|iPod/, "iOS"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Linux/, "Linux"],
];

// Quanto basta a riconoscere un dispositivo nell'elenco; il testo completo resta nel DB
export function describeDevice(userAgent: string | null): string {
  if (!userAgent) return "Dispositivo sconosciuto";
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  // Senza browser riconosciuto è un programma (curl, script): basta il suo nome
  const client = browser ?? userAgent.split(/[\s/]/)[0];
  return system ? `${client} su ${system}` : client;
}
