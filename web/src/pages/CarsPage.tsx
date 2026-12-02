import { useQuery } from "@tanstack/react-query";
import DlcBadge from "../components/DlcBadge";
import QueryStatus from "../components/QueryStatus";
import { api } from "../lib/api";
import { CLASS_LABEL, CLASS_ORDER } from "../lib/format";

export default function CarsPage() {
  const cars = useQuery({ queryKey: ["cars"], queryFn: api.cars });

  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Auto</h1>
      {!cars.data ? (
        <QueryStatus query={cars} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {CLASS_ORDER.map((carClass) => {
            const inClass = cars.data.filter((car) => car.class === carClass);
            if (inClass.length === 0) return null;
            return (
              <section key={carClass}>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">
                  {CLASS_LABEL[carClass]} · {inClass.length}
                </h2>
                <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
                  {inClass.map((car) => (
                    <li key={car.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span>
                        {car.manufacturer} <span className="text-zinc-400">{car.model}</span>
                      </span>
                      {car.dlcPack && <DlcBadge pack={car.dlcPack} />}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
