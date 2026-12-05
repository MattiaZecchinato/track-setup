import type { FastifyInstance } from "fastify";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { lapTimes, users } from "../db/schema.js";
import { requireUser, type SessionUser } from "../lib/auth.js";
import { importState, RESULTS_DIR, runImport } from "../lib/lapImport.js";

// Ognuno vede solo il proprio pezzo del resoconto: l'import gira per tutti gli account insieme
async function statusFor(user: SessionUser) {
  const db = getDb();
  const [[profile], [saved]] = await Promise.all([
    db.select({ driverName: users.lmuDriverName }).from(users).where(eq(users.id, user.id)),
    db
      .select({ laps: count() })
      .from(lapTimes)
      .where(and(eq(lapTimes.userId, user.id), eq(lapTimes.source, "import"))),
  ]);
  const { enabled, running, lastRun } = importState();
  return {
    enabled,
    resultsDir: RESULTS_DIR,
    driverName: profile.driverName,
    running,
    savedLaps: saved.laps,
    lastRun: lastRun && {
      finishedAt: lastRun.finishedAt,
      files: lastRun.files,
      unreadableFiles: lastRun.unreadable.length,
      mine: lastRun.byUser.get(user.id) ?? null,
    },
  };
}

export async function importRoutes(app: FastifyInstance) {
  app.get("/api/imports", async (req) => statusFor(await requireUser(req)));

  app.post("/api/imports", async (req, reply) => {
    const user = await requireUser(req);
    if (!importState().enabled) {
      return reply.code(409).send({ error: `Cartella dei risultati di LMU non trovata: ${RESULTS_DIR}` });
    }
    await runImport();
    return statusFor(user);
  });
}
