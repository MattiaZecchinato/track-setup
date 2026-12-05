import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { FastifyReply, FastifyRequest } from "fastify";
import { eq, lt } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { sessions, users } from "../db/schema.js";
import { HttpError } from "./httpError.js";

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, keyLength: number) => Promise<Buffer>;

export const SESSION_COOKIE = "ts_session";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export type SessionUser = { id: string; email: string; displayName: string };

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

export async function startSession(reply: FastifyReply, userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await getDb().insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  // Niente secure: il sito gira solo in locale su http, con secure il browser scarterebbe il cookie
  reply.setCookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt });
}

export async function endSession(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = req.cookies[SESSION_COOKIE];
  if (token) await getDb().delete(sessions).where(eq(sessions.id, hashToken(token)));
  reply.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function sessionUser(req: FastifyRequest): Promise<SessionUser | null> {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return null;
  const db = getDb();
  const id = hashToken(token);
  const [row] = await db
    .select({ id: users.id, email: users.email, displayName: users.displayName, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id));
  if (!row) return null;
  if (row.expiresAt <= new Date()) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }
  const { expiresAt: _, ...user } = row;
  return user;
}

// L'utente si ricava sempre dalla sessione, mai da un id mandato dal client
export async function requireUser(req: FastifyRequest): Promise<SessionUser> {
  const user = await sessionUser(req);
  if (!user) throw new HttpError(401, "Accedi per continuare");
  return user;
}

export async function pruneExpiredSessions(): Promise<void> {
  await getDb().delete(sessions).where(lt(sessions.expiresAt, new Date()));
}
