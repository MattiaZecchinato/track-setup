import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { users } from "../db/schema.js";
import { requireUser } from "../lib/auth.js";
import { requestImport } from "../lib/lapImport.js";
import { readLmuPlayerName } from "../lib/lmu.js";

type ProfileBody = { displayName: string; lmuDriverName: string | null };

const profileSchema = {
  body: {
    type: "object",
    required: ["displayName", "lmuDriverName"],
    properties: {
      displayName: { type: "string", minLength: 1, maxLength: 40 },
      lmuDriverName: { type: ["string", "null"], maxLength: 64 },
    },
  },
};

const profileColumns = { email: users.email, displayName: users.displayName, lmuDriverName: users.lmuDriverName };

// Drizzle avvolge l'errore di Postgres: il codice sta nella causa
const isUniqueViolation = (err: unknown) => {
  const { code, cause } = err as { code?: string; cause?: { code?: string } };
  return (cause?.code ?? code) === "23505";
};

export async function profileRoutes(app: FastifyInstance) {
  app.get("/api/profile", async (req) => {
    const user = await requireUser(req);
    const [profile] = await getDb().select(profileColumns).from(users).where(eq(users.id, user.id));
    // Il profilo deve aprirsi anche se il file di LMU è illeggibile: si perde solo il suggerimento
    const detectedDriverName = await readLmuPlayerName().catch((err) => {
      req.log.warn(err, "Nome pilota di LMU non leggibile");
      return null;
    });
    return { ...profile, detectedDriverName };
  });

  app.put<{ Body: ProfileBody }>("/api/profile", { schema: profileSchema }, async (req, reply) => {
    const user = await requireUser(req);
    const displayName = req.body.displayName.trim();
    if (!displayName) return reply.code(400).send({ error: "Scegli un nome da mostrare" });
    const lmuDriverName = req.body.lmuDriverName?.trim() || null;
    try {
      const [profile] = await getDb()
        .update(users)
        .set({ displayName, lmuDriverName })
        .where(eq(users.id, user.id))
        .returning(profileColumns);
      // Con un nome pilota nuovo i suoi giri sono già nei file: si importano subito, senza aspettare la prossima sessione
      if (lmuDriverName) requestImport();
      return profile;
    } catch (err) {
      if (isUniqueViolation(err)) {
        return reply.code(409).send({ error: "Questo nome pilota è già collegato a un altro account" });
      }
      throw err;
    }
  });
}
