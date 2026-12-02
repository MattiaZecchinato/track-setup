import pg from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema.js";
import { config } from "../config.js";

export type Db = NodePgDatabase<typeof schema>;

export class DbNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL non configurato: compila il file .env nella root del progetto");
  }
}

let pool: pg.Pool | undefined;
let db: Db | undefined;

export function getDb(): Db {
  if (db) return db;
  if (!config.databaseUrl) throw new DbNotConfiguredError();
  pool = new pg.Pool({ connectionString: config.databaseUrl, max: 5 });
  db = drizzle(pool, { schema });
  return db;
}

export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = undefined;
  db = undefined;
}
