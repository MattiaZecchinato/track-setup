import type { FastifyInstance } from "fastify";
import { and, desc, eq, gt, lt, ne } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { authEvents, sessions } from "../db/schema.js";
import { requireUser } from "../lib/auth.js";
import { describeDevice, recordAuthEvents } from "../lib/authEvents.js";

const EVENTS_PAGE = 50;

export async function sessionRoutes(app: FastifyInstance) {
  app.get("/api/auth/sessions", async (req) => {
    const user = await requireUser(req);
    const rows = await getDb()
      .select({
        id: sessions.id,
        createdAt: sessions.createdAt,
        lastSeenAt: sessions.lastSeenAt,
        persistent: sessions.persistent,
        ip: sessions.ip,
        userAgent: sessions.userAgent,
        host: sessions.host,
      })
      .from(sessions)
      .where(and(eq(sessions.userId, user.id), gt(sessions.expiresAt, new Date())))
      .orderBy(desc(sessions.lastSeenAt));
    return rows.map(({ userAgent, ...session }) => ({
      ...session,
      device: describeDevice(userAgent),
      current: session.id === req.auth!.sessionId,
    }));
  });

  app.delete<{ Params: { id: string } }>(
    "/api/auth/sessions/:id",
    { schema: { params: { type: "object", required: ["id"], properties: { id: { type: "string", maxLength: 64 } } } } },
    async (req, reply) => {
      const user = await requireUser(req);
      if (req.params.id === req.auth!.sessionId) {
        return reply.code(400).send({ error: "Per chiudere questa sessione usa Esci" });
      }
      // La condizione sull'utente fa sì che una sessione altrui risulti semplicemente inesistente
      const closed = await getDb()
        .delete(sessions)
        .where(and(eq(sessions.id, req.params.id), eq(sessions.userId, user.id)))
        .returning({ id: sessions.id });
      if (closed.length === 0) return reply.code(404).send({ error: "Sessione non trovata" });
      await recordAuthEvents(req, [{ type: "session_revoked", userId: user.id, sessionId: req.params.id }]);
      return { closed: 1 };
    },
  );

  app.post("/api/auth/sessions/close-others", async (req) => {
    const user = await requireUser(req);
    const closed = await getDb()
      .delete(sessions)
      .where(and(eq(sessions.userId, user.id), ne(sessions.id, req.auth!.sessionId)))
      .returning({ id: sessions.id });
    await recordAuthEvents(
      req,
      closed.map(({ id }) => ({ type: "session_revoked" as const, userId: user.id, sessionId: id })),
    );
    return { closed: closed.length };
  });

  app.get<{ Querystring: { before?: number } }>(
    "/api/auth/events",
    { schema: { querystring: { type: "object", properties: { before: { type: "integer", minimum: 1 } } } } },
    async (req) => {
      const user = await requireUser(req);
      const rows = await getDb()
        .select({
          id: authEvents.id,
          type: authEvents.type,
          sessionId: authEvents.sessionId,
          ip: authEvents.ip,
          userAgent: authEvents.userAgent,
          host: authEvents.host,
          createdAt: authEvents.createdAt,
        })
        .from(authEvents)
        .where(
          and(eq(authEvents.userId, user.id), req.query.before ? lt(authEvents.id, req.query.before) : undefined),
        )
        .orderBy(desc(authEvents.id))
        .limit(EVENTS_PAGE + 1);
      return {
        events: rows.slice(0, EVENTS_PAGE).map(({ userAgent, sessionId, ...event }) => ({
          ...event,
          device: describeDevice(userAgent),
          currentSession: sessionId === req.auth!.sessionId,
        })),
        hasMore: rows.length > EVENTS_PAGE,
      };
    },
  );
}
