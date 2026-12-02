import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Fastify, { type FastifyError } from "fastify";
import { config } from "./config.js";
import { DbNotConfiguredError } from "./db/index.js";
import { carRoutes } from "./routes/cars.js";
import { setupRoutes } from "./routes/setups.js";
import { trackRoutes } from "./routes/tracks.js";

const app = Fastify({ logger: { level: "warn" } });

app.setErrorHandler((err: FastifyError, req, reply) => {
  if (err instanceof DbNotConfiguredError) return reply.code(503).send({ error: err.message });
  if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: err.message });
  req.log.error(err);
  return reply.code(500).send({ error: "Errore interno del server" });
});

app.get("/api/health", async () => ({ ok: true, db: config.databaseUrl !== null }));
await app.register(trackRoutes);
await app.register(carRoutes);
await app.register(setupRoutes);

// In produzione il backend serve anche il frontend buildato
const webDist = fileURLToPath(new URL("../../web/dist", import.meta.url));
if (existsSync(webDist)) {
  const { default: fastifyStatic } = await import("@fastify/static");
  await app.register(fastifyStatic, { root: webDist });
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith("/api")) return reply.code(404).send({ error: "Not found" });
    return reply.sendFile("index.html");
  });
}

try {
  await app.listen({ port: config.port, host: "0.0.0.0" });
  console.log(`Backend su http://localhost:${config.port}`);
  console.log(`DB Neon: ${config.databaseUrl ? "configurato" : "NON configurato (compila .env)"}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
