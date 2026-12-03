import type { FastifyInstance } from "fastify";
import { getDb } from "../db/index.js";

export async function carRoutes(app: FastifyInstance) {
  // L'ordine per classe segue quello dell'enum in Postgres (Hypercar prima)
  app.get("/api/cars", async () => {
    return getDb().query.cars.findMany({
      with: { versions: { orderBy: (v, { asc, desc }) => [asc(v.series), desc(v.year)] } },
      orderBy: (c, { asc }) => [asc(c.class), asc(c.manufacturer), asc(c.model)],
    });
  });
}
