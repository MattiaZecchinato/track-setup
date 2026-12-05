import type { FastifyInstance } from "fastify";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { lapTimes } from "../db/schema.js";
import { requireUser } from "../lib/auth.js";

// Tetto di sicurezza: anche dopo mesi di sessioni su un layout si resta molto sotto
const MAX_LAPS = 2000;

export async function myLapRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: number } }>(
    "/api/layouts/:id/my-laps",
    { schema: { params: { type: "object", required: ["id"], properties: { id: { type: "integer" } } } } },
    async (req) => {
      const user = await requireUser(req);
      return getDb()
        .select({
          id: lapTimes.id,
          carVersionId: lapTimes.carVersionId,
          lapNumber: lapTimes.lapNumber,
          lapTimeMs: lapTimes.lapTimeMs,
          sector1Ms: lapTimes.sector1Ms,
          sector2Ms: lapTimes.sector2Ms,
          sector3Ms: lapTimes.sector3Ms,
          topSpeedKph: lapTimes.topSpeedKph,
          tyreCompound: lapTimes.tyreCompound,
          sessionType: lapTimes.sessionType,
          condition: lapTimes.condition,
          recordedAt: lapTimes.recordedAt,
        })
        .from(lapTimes)
        .where(and(eq(lapTimes.userId, user.id), eq(lapTimes.layoutId, req.params.id)))
        .orderBy(desc(lapTimes.recordedAt))
        .limit(MAX_LAPS);
    },
  );
}
