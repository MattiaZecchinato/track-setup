import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { config } from "../config.js";

type LmuSettings = { DRIVER?: { "Player Name"?: unknown } };

// Il nome impostato in LMU su questo PC; null se il gioco non è installato in config.lmuDir
export async function readLmuPlayerName(): Promise<string | null> {
  let text: string;
  try {
    text = await readFile(join(config.lmuDir, "UserData", "player", "Settings.JSON"), "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  const name = (JSON.parse(text) as LmuSettings).DRIVER?.["Player Name"];
  return typeof name === "string" && name.trim() ? name.trim() : null;
}
