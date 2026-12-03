import { sql } from "drizzle-orm";
import { closeDb, getDb } from "./index.js";
import { CORNERS } from "./cornersData.js";
import { CARS } from "./carsData.js";
import { carVersions, cars, corners, trackLayouts, tracks } from "./schema.js";
import { TRACKS } from "./seedData.js";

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
        const [layoutRow] = await tx
          .insert(trackLayouts)
          .values({ ...layout, trackId: row.id })
          .onConflictDoUpdate({ target: [trackLayouts.trackId, trackLayouts.slug], set: layout })
          .returning({ id: trackLayouts.id });

        // Le curve generate valgono per il tracciato principale, l'unico di cui abbiamo la geometria
        const trackCorners = layout.isDefault ? (CORNERS[track.slug] ?? []) : [];
        if (trackCorners.length > 0) {
          await tx
            .insert(corners)
            .values(trackCorners.map((corner) => ({ ...corner, layoutId: layoutRow.id })))
            .onConflictDoUpdate({
              target: [corners.layoutId, corners.number],
              set: { name: sql`excluded.name`, distanceM: sql`excluded.distance_m` },
            });
        }
      }
    }

    for (const { versions, ...car } of CARS) {
      const [row] = await tx
        .insert(cars)
        .values(car)
        .onConflictDoUpdate({ target: cars.slug, set: car })
        .returning({ id: cars.id });

      for (const { livery: _livery, ...version } of versions) {
        await tx
          .insert(carVersions)
          .values({ ...version, carId: row.id })
          .onConflictDoUpdate({ target: [carVersions.carId, carVersions.series, carVersions.year], set: version });
      }
    }
  });
  const cornerCount = Object.values(CORNERS).reduce((sum, list) => sum + list.length, 0);
  const versionCount = CARS.reduce((sum, car) => sum + car.versions.length, 0);
  console.log(
    `Seed completato: ${TRACKS.length} circuiti, ${cornerCount} curve, ${CARS.length} auto in ${versionCount} versioni`,
  );
} finally {
  await closeDb();
}
