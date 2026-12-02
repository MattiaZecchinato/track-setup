import { CLASS_LABEL, CLASS_ORDER } from "../../lib/format";
import type { Car } from "../../lib/types";

export default function CarSelect({
  cars,
  value,
  onChange,
}: {
  cars: Car[];
  value: number | null;
  onChange: (carId: number | null) => void;
}) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-zinc-400">Auto</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5"
      >
        <option value="">Scegli un'auto…</option>
        {CLASS_ORDER.map((carClass) => (
          <optgroup key={carClass} label={CLASS_LABEL[carClass]}>
            {cars
              .filter((car) => car.class === carClass)
              .map((car) => (
                <option key={car.id} value={car.id}>
                  {car.manufacturer} {car.model}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
