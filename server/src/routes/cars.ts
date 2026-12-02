import type { FastifyInstance } from "fastify";
import { asc } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { cars } from "../db/schema.js";

export async function carRoutes(app: FastifyInstance) {
  // L'ordine per classe segue quello dell'enum in Postgres (Hypercar prima)
  app.get("/api/cars", async () => {
    return getDb().select().from(cars).orderBy(asc(cars.class), asc(cars.manufacturer), asc(cars.model));
  });
}
