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
    <label className="grid gap-1.5 text-sm">
      <span className="text-mist">Auto</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        className="field min-w-72 text-base"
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
