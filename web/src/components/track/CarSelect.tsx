import { useState } from "react";
import { CLASS_ORDER } from "../../lib/format";
import { listSeasons, seasonOf, versionIn, versionModel } from "../../lib/seasons";
import type { Car } from "../../lib/types";
import ClassChip from "../ClassChip";
import Select from "../Select";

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
      <Select
        label="Stagione"
        value={seasonKey}
        onChange={changeSeason}
        options={seasons.map((season) => ({ value: season.key, label: season.label }))}
      />
      <Select
        label="Auto"
        placeholder="Scegli un'auto…"
        value={value}
        onChange={onChange}
        className="min-w-72"
        groups={CLASS_ORDER.flatMap((carClass) => {
          const options = cars
            .filter((car) => car.class === carClass)
            .flatMap((car) => {
              const version = seasonKey ? versionIn(car, seasonKey) : undefined;
              return version ? [{ value: version.id, label: `${car.manufacturer} ${versionModel(car, version)}` }] : [];
            });
          return options.length > 0 ? [{ key: carClass, label: <ClassChip carClass={carClass} />, options }] : [];
        })}
      />
    </>
  );
}
