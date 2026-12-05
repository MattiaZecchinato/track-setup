import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { and, eq, lt } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { retiredSessionTokens, sessions, users } from "../db/schema.js";
import { recordAuthEvent, requestOrigin } from "./authEvents.js";
import { HttpError } from "./httpError.js";

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, keyLength: number) => Promise<Buffer>;

export const SESSION_COOKIE = "ts_session";
const MINUTE = 60_000;
// Ogni quanto cambia il token di una sessione in uso: un cookie copiato vale al massimo fino alla rotazione
const ROTATE_EVERY_MS = 15 * MINUTE;
// Il sito manda più richieste in parallelo: quelle partite con il token appena sostituito non sono un furto
const ROTATION_GRACE_MS = 30_000;
// Scadenza dall'ultimo utilizzo: con "Ricordami" un mese, senza mezza giornata
const PERSISTENT_IDLE_MS = 30 * 24 * 60 * MINUTE;
const BROWSER_IDLE_MS = 12 * 60 * MINUTE;
// L'ultimo utilizzo serve all'elenco delle sessioni: scriverlo a ogni richiesta non aggiunge niente
const TOUCH_EVERY_MS = MINUTE;

export type SessionUser = { id: string; email: string; displayName: string };
export type RequestAuth = { user: SessionUser; sessionId: string };

declare module "fastify" {
  interface FastifyRequest {
    auth: RequestAuth | null;
  }
}

// "schema$sale$hash": lo schema in testa permette di cambiare algoritmo in futuro senza invalidare le password esistenti
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scrypt(password, Buffer.from(salt, "base64"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Nel DB solo l'hash del token: quello in chiaro esiste solo nel cookie
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");
const idleMs = (persistent: boolean) => (persistent ? PERSISTENT_IDLE_MS : BROWSER_IDLE_MS);

function setSessionCookie(reply: FastifyReply, token: string, persistent: boolean, expiresAt: Date) {
  // Niente secure: il sito gira solo in locale su http, con secure il browser scarterebbe il cookie.
  // Senza "Ricordami" niente expires: il browser lo butta quando si chiude
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: persistent ? expiresAt : undefined,
  });
}

const clearSessionCookie = (reply: FastifyReply) => reply.clearCookie(SESSION_COOKIE, { path: "/" });

export async function deleteSession(sessionId: string): Promise<void> {
  await getDb().delete(sessions).where(eq(sessions.id, sessionId));
}

export async function startSession(
  req: FastifyRequest,
  reply: FastifyReply,
  userId: string,
  persistent: boolean,
): Promise<string> {
  // Un accesso nuovo sostituisce la sessione con cui è arrivata la richiesta, se c'era
  if (req.auth) await deleteSession(req.auth.sessionId);
  const token = newToken();
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + idleMs(persistent));
  await getDb()
    .insert(sessions)
    .values({ id, userId, tokenHash: hashToken(token), persistent, expiresAt, ...requestOrigin(req) });
  setSessionCookie(reply, token, persistent, expiresAt);
  return id;
}

export async function endSession(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (req.auth) await deleteSession(req.auth.sessionId);
  clearSessionCookie(reply);
}

const sessionColumns = {
  sessionId: sessions.id,
  tokenRotatedAt: sessions.tokenRotatedAt,
  lastSeenAt: sessions.lastSeenAt,
  persistent: sessions.persistent,
  expiresAt: sessions.expiresAt,
  user: { id: users.id, email: users.email, displayName: users.displayName },
};

type FoundSession = { current: boolean } & Awaited<ReturnType<typeof findByToken>>[number];

function findByToken(hash: string) {
  return getDb()
    .select(sessionColumns)
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, hash));
}

// Token non più attuale: o è appena stato sostituito (richiesta in parallelo) o qualcuno ne ha una copia
async function findByRetiredToken(req: FastifyRequest, hash: string, now: number): Promise<FoundSession | null> {
  const db = getDb();
  const [retired] = await db
    .select({ ...sessionColumns, retiredAt: retiredSessionTokens.retiredAt })
    .from(retiredSessionTokens)
    .innerJoin(sessions, eq(sessions.id, retiredSessionTokens.sessionId))
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(retiredSessionTokens.tokenHash, hash));
  if (!retired) return null;
  const { retiredAt, ...session } = retired;
  if (now - retiredAt.getTime() <= ROTATION_GRACE_MS) return { ...session, current: false };

  // Si chiude la sessione per tutti: chi ha il token nuovo potrebbe essere proprio chi l'ha rubato
  await deleteSession(session.sessionId);
  await recordAuthEvent(req, { type: "token_reuse", userId: session.user.id, sessionId: session.sessionId });
  req.log.warn(`Token di sessione riusato dopo la rotazione: sessione ${session.sessionId} chiusa`);
  return null;
}

async function resolveSession(req: FastifyRequest, reply: FastifyReply): Promise<RequestAuth | null> {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return null;
  const db = getDb();
  const hash = hashToken(token);
  const now = Date.now();

  const [found] = await findByToken(hash);
  const session = found ? { ...found, current: true } : await findByRetiredToken(req, hash, now);
  if (!session) {
    clearSessionCookie(reply);
    return null;
  }
  if (session.expiresAt.getTime() <= now) {
    await deleteSession(session.sessionId);
    clearSessionCookie(reply);
    return null;
  }

  const expiresAt = new Date(now + idleMs(session.persistent));
  if (session.current && now - session.tokenRotatedAt.getTime() >= ROTATE_EVERY_MS) {
    const nextToken = newToken();
    const rotated = await db.transaction(async (tx) => {
      // La condizione sul token vecchio fa vincere una sola rotazione se due richieste ci provano insieme
      const updated = await tx
        .update(sessions)
        .set({ tokenHash: hashToken(nextToken), tokenRotatedAt: new Date(now), lastSeenAt: new Date(now), expiresAt })
        .where(and(eq(sessions.id, session.sessionId), eq(sessions.tokenHash, hash)))
        .returning({ id: sessions.id });
      if (updated.length === 0) return false;
      await tx.insert(retiredSessionTokens).values({ tokenHash: hash, sessionId: session.sessionId, retiredAt: new Date(now) });
      return true;
    });
    // Chi perde la gara resta valido grazie alla tolleranza: il cookie nuovo lo riceve la richiesta che ha vinto
    if (rotated) setSessionCookie(reply, nextToken, session.persistent, expiresAt);
  } else if (now - session.lastSeenAt.getTime() >= TOUCH_EVERY_MS) {
    await db.update(sessions).set({ lastSeenAt: new Date(now), expiresAt }).where(eq(sessions.id, session.sessionId));
  }
  return { user: session.user, sessionId: session.sessionId };
}

// La sessione si risolve una volta per richiesta: è qui che il token ruota e la scadenza si sposta in avanti
export function registerSessionHook(app: FastifyInstance): void {
  app.decorateRequest("auth", null);
  app.addHook("onRequest", async (req, reply) => {
    // Solo l'API: i file statici del sito non devono toccare il DB
    if (req.url.startsWith("/api/")) req.auth = await resolveSession(req, reply);
  });
}

// L'utente si ricava sempre dalla sessione, mai da un id mandato dal client
export async function requireUser(req: FastifyRequest): Promise<SessionUser> {
  if (!req.auth) throw new HttpError(401, "Accedi per continuare");
  return req.auth.user;
}

export async function pruneExpiredSessions(): Promise<void> {
  await getDb().delete(sessions).where(lt(sessions.expiresAt, new Date()));
}
