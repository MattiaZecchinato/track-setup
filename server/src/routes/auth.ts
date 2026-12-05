import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { users } from "../db/schema.js";
import { endSession, hashPassword, sessionUser, startSession, verifyPassword } from "../lib/auth.js";

type Credentials = { email: string; password: string };
type Registration = Credentials & { displayName: string };

const email = { type: "string", format: "email", maxLength: 254 };

const loginSchema = {
  body: {
    type: "object",
    required: ["email", "password"],
    properties: { email, password: { type: "string", minLength: 1, maxLength: 200 } },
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
    },
  },
};

const publicUser = { id: users.id, email: users.email, displayName: users.displayName };

export async function authRoutes(app: FastifyInstance) {
  app.get("/api/auth/me", async (req) => ({ user: await sessionUser(req) }));

  app.post<{ Body: Registration }>("/api/auth/register", { schema: registerSchema }, async (req, reply) => {
    const displayName = req.body.displayName.trim();
    if (!displayName) return reply.code(400).send({ error: "Scegli un nome da mostrare" });
    const [user] = await getDb()
      .insert(users)
      .values({ email: req.body.email.trim(), displayName, passwordHash: await hashPassword(req.body.password) })
      .onConflictDoNothing()
      .returning(publicUser);
    if (!user) return reply.code(409).send({ error: "Esiste già un account con questa email" });
    await startSession(reply, user.id);
    return { user };
  });

  app.post<{ Body: Credentials }>("/api/auth/login", { schema: loginSchema }, async (req, reply) => {
    const [row] = await getDb()
      .select({ ...publicUser, passwordHash: users.passwordHash })
      .from(users)
      .where(sql`lower(${users.email}) = lower(${req.body.email.trim()})`);
    // Stessa risposta per email sconosciuta e password sbagliata: il motivo vero va solo nel log
    if (!row || !(await verifyPassword(req.body.password, row.passwordHash))) {
      req.log.warn(row ? "Accesso fallito: password errata" : "Accesso fallito: email sconosciuta");
      return reply.code(401).send({ error: "Email o password errate" });
    }
    const { passwordHash: _, ...user } = row;
    await startSession(reply, user.id);
    return { user };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    await endSession(req, reply);
    return { ok: true };
  });
}
