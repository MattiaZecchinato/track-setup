import { useState } from "react";
import { CLASS_LABEL, CLASS_ORDER } from "../../lib/format";
import { listSeasons, seasonOf, versionIn, versionModel } from "../../lib/seasons";
import type { Car } from "../../lib/types";

// Setup e tempi sono della versione di stagione, quindi si sceglie prima la stagione e poi l'auto
export default function CarSelect({
  cars,
  value,
  onChange,
}: {
  cars: Car[];
  value: number | null;
  onChange: (carVersionId: number | null) => void;
}) {
  const seasons = listSeasons(cars.flatMap((car) => car.versions));
  const selected = cars.flatMap((car) => car.versions.map((version) => ({ car, version }))).find((e) => e.version.id === value);
  const [seasonKey, setSeasonKey] = useState(selected ? seasonOf(selected.version).key : seasons[0]?.key);

  // Cambiando stagione si resta sulla stessa auto, se in quella stagione c'è
  const changeSeason = (key: string) => {
    setSeasonKey(key);
    onChange(selected ? (versionIn(selected.car, key)?.id ?? null) : null);
  };

  return (
    <>
      <label className="grid gap-1.5 text-sm">
        <span className="text-mist">Stagione</span>
        <select value={seasonKey} onChange={(e) => changeSeason(e.target.value)} className="field text-base">
          {seasons.map((season) => (
            <option key={season.key} value={season.key}>
              {season.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-sm">
        <span className="text-mist">Auto</span>
        <select
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
          className="field min-w-72 text-base"
        >
          <option value="">Scegli un'auto…</option>
          {CLASS_ORDER.map((carClass) => {
            const entries = cars
              .filter((car) => car.class === carClass)
              .flatMap((car) => {
                const version = seasonKey ? versionIn(car, seasonKey) : undefined;
                return version ? [{ car, version }] : [];
              });
            if (entries.length === 0) return null;
            return (
              <optgroup key={carClass} label={CLASS_LABEL[carClass]}>
                {entries.map(({ car, version }) => (
                  <option key={version.id} value={version.id}>
                    {car.manufacturer} {versionModel(car, version)}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </label>
    </>
  );
}
