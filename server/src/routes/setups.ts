import type { FastifyInstance } from "fastify";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { lapTimes, setups } from "../db/schema.js";

type CarLayoutQuery = { Querystring: { carId: number; layoutId: number } };

const carLayoutSchema = {
  querystring: {
    type: "object",
    required: ["carId", "layoutId"],
    properties: { carId: { type: "integer" }, layoutId: { type: "integer" } },
  },
};

export async function setupRoutes(app: FastifyInstance) {
  app.get<CarLayoutQuery>("/api/setups", { schema: carLayoutSchema }, async (req) => {
    return getDb()
      .select()
      .from(setups)
      .where(
        and(
          eq(setups.carId, req.query.carId),
          eq(setups.layoutId, req.query.layoutId),
          or(isNull(setups.userId), eq(setups.isPublic, true)),
        ),
      )
      .orderBy(asc(setups.kind), asc(setups.name));
  });

  app.get<CarLayoutQuery>("/api/lap-times", { schema: carLayoutSchema }, async (req) => {
    return getDb()
      .select()
      .from(lapTimes)
      .where(
        and(
          eq(lapTimes.carId, req.query.carId),
          eq(lapTimes.layoutId, req.query.layoutId),
          isNull(lapTimes.userId),
        ),
      )
      .orderBy(asc(lapTimes.lapTimeMs))
      .limit(50);
  });
}
