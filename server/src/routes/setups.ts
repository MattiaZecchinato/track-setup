import type { FastifyInstance } from "fastify";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { lapTimes, setups } from "../db/schema.js";

type CarVersionLayoutQuery = { Querystring: { carVersionId: number; layoutId: number } };

const carVersionLayoutSchema = {
  querystring: {
    type: "object",
    required: ["carVersionId", "layoutId"],
    properties: { carVersionId: { type: "integer" }, layoutId: { type: "integer" } },
  },
};

export async function setupRoutes(app: FastifyInstance) {
  app.get<CarVersionLayoutQuery>("/api/setups", { schema: carVersionLayoutSchema }, async (req) => {
    return getDb()
      .select()
      .from(setups)
      .where(
        and(
          eq(setups.carVersionId, req.query.carVersionId),
          eq(setups.layoutId, req.query.layoutId),
          or(isNull(setups.userId), eq(setups.isPublic, true)),
        ),
      )
      .orderBy(asc(setups.kind), asc(setups.name));
  });

  app.get<CarVersionLayoutQuery>("/api/lap-times", { schema: carVersionLayoutSchema }, async (req) => {
    return getDb()
      .select()
      .from(lapTimes)
      .where(
        and(
          eq(lapTimes.carVersionId, req.query.carVersionId),
          eq(lapTimes.layoutId, req.query.layoutId),
          isNull(lapTimes.userId),
        ),
      )
      .orderBy(asc(lapTimes.lapTimeMs))
      .limit(50);
  });
}
