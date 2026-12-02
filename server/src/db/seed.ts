import { closeDb, getDb } from "./index.js";
import { cars, trackLayouts, tracks } from "./schema.js";
import { CARS, TRACKS } from "./seedData.js";

// Idempotente: si può rilanciare dopo aver corretto seedData.ts
try {
  await getDb().transaction(async (tx) => {
    for (const { layouts, ...track } of TRACKS) {
      const [row] = await tx
        .insert(tracks)
        .values(track)
        .onConflictDoUpdate({ target: tracks.slug, set: track })
        .returning({ id: tracks.id });

      for (const layout of layouts) {
        await tx
          .insert(trackLayouts)
          .values({ ...layout, trackId: row.id })
          .onConflictDoUpdate({ target: [trackLayouts.trackId, trackLayouts.slug], set: layout });
      }
    }

    for (const car of CARS) {
      await tx.insert(cars).values(car).onConflictDoUpdate({ target: cars.slug, set: car });
    }
  });
  console.log(`Seed completato: ${TRACKS.length} circuiti, ${CARS.length} auto`);
} finally {
  await closeDb();
}
