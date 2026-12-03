import type { FastifyInstance } from "fastify";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { cornerRefs, corners, trackLayouts, tracks } from "../db/schema.js";

const layoutOrder = [desc(trackLayouts.isDefault), asc(trackLayouts.name)];

export async function trackRoutes(app: FastifyInstance) {
  app.get("/api/tracks", async () => {
    return getDb().query.tracks.findMany({
      orderBy: [asc(tracks.name)],
      with: { layouts: { orderBy: layoutOrder } },
    });
  });

  app.get<{ Params: { slug: string } }>("/api/tracks/:slug", async (req, reply) => {
    const track = await getDb().query.tracks.findFirst({
      where: eq(tracks.slug, req.params.slug),
      with: {
        layouts: {
          orderBy: layoutOrder,
          with: { corners: { orderBy: [asc(corners.number)] } },
        },
      },
    });
    if (!track) return reply.code(404).send({ error: "Circuito non trovato" });
    return track;
  });

  app.get<{ Params: { id: number }; Querystring: { carVersionId: number } }>(
    "/api/layouts/:id/corner-refs",
    {
      schema: {
        params: { type: "object", required: ["id"], properties: { id: { type: "integer" } } },
        querystring: { type: "object", required: ["carVersionId"], properties: { carVersionId: { type: "integer" } } },
      },
    },
    async (req) => {
      const db = getDb();
      const layoutCorners = db.select({ id: corners.id }).from(corners).where(eq(corners.layoutId, req.params.id));
      // Finché non c'è l'auth si espongono solo i dati di riferimento
      return db
        .select()
        .from(cornerRefs)
        .where(
          and(
            inArray(cornerRefs.cornerId, layoutCorners),
            eq(cornerRefs.carVersionId, req.query.carVersionId),
            isNull(cornerRefs.userId),
          ),
        );
    },
  );
}
