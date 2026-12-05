import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

// Il .env sta nella root del monorepo; il path relativo al file vale sia da src/ sia da dist/
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)), quiet: true });

export const config = {
  port: Number(process.env.PORT ?? 8020),
  databaseUrl: process.env.DATABASE_URL || null,
  // Installazione di LMU su questo PC: da qui si leggono nome pilota e risultati delle sessioni
  lmuDir: process.env.LMU_DIR || "C:/Program Files (x86)/Steam/steamapps/common/Le Mans Ultimate",
};
