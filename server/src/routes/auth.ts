import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { users } from "../db/schema.js";
import { endSession, hashPassword, startSession, verifyPassword } from "../lib/auth.js";
import { recordAuthEvent } from "../lib/authEvents.js";

type Credentials = { email: string; password: string; remember?: boolean };
type Registration = Credentials & { displayName: string };

const email = { type: "string", format: "email", maxLength: 254 };
const remember = { type: "boolean" };

const loginSchema = {
  body: {
    type: "object",
    required: ["email", "password"],
    properties: { email, password: { type: "string", minLength: 1, maxLength: 200 }, remember },
  },
};

const registerSchema = {
  body: {
    type: "object",
    required: ["email", "password", "displayName"],
    properties: {
      email,
      password: { type: "string", minLength: 8, maxLength: 200 },
      displayName: { type: "string", minLength: 1, maxLength: 40 },
      remember,
    },
  },
};

const publicUser = { id: users.id, email: users.email, displayName: users.displayName };

export async function authRoutes(app: FastifyInstance) {
  app.get("/api/auth/me", async (req) => ({ user: req.auth?.user ?? null }));

  app.post<{ Body: Registration }>("/api/auth/register", { schema: registerSchema }, async (req, reply) => {
    const displayName = req.body.displayName.trim();
    if (!displayName) return reply.code(400).send({ error: "Scegli un nome da mostrare" });
    const [user] = await getDb()
      .insert(users)
      .values({ email: req.body.email.trim(), displayName, passwordHash: await hashPassword(req.body.password) })
      .onConflictDoNothing()
      .returning(publicUser);
    if (!user) return reply.code(409).send({ error: "Esiste già un account con questa email" });
    const sessionId = await startSession(req, reply, user.id, req.body.remember ?? false);
    await recordAuthEvent(req, { type: "register", userId: user.id, sessionId });
    return { user };
  });

  app.post<{ Body: Credentials }>("/api/auth/login", { schema: loginSchema }, async (req, reply) => {
    const attempted = req.body.email.trim();
    const [row] = await getDb()
      .select({ ...publicUser, passwordHash: users.passwordHash })
      .from(users)
      .where(sql`lower(${users.email}) = lower(${attempted})`);
    // Stessa risposta per email sconosciuta e password sbagliata: la differenza resta solo nel registro
    if (!row || !(await verifyPassword(req.body.password, row.passwordHash))) {
      await recordAuthEvent(req, { type: "login_failed", userId: row?.id ?? null, email: attempted });
      return reply.code(401).send({ error: "Email o password errate" });
    }
    const { passwordHash: _, ...user } = row;
    const sessionId = await startSession(req, reply, user.id, req.body.remember ?? false);
    await recordAuthEvent(req, { type: "login", userId: user.id, sessionId });
    return { user };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const auth = req.auth;
    await endSession(req, reply);
    if (auth) await recordAuthEvent(req, { type: "logout", userId: auth.user.id, sessionId: auth.sessionId });
    return { ok: true };
  });
}
