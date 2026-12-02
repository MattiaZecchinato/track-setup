import { useQuery } from "@tanstack/react-query";
import ClassChip from "../components/ClassChip";
import DlcBadge from "../components/DlcBadge";
import QueryStatus from "../components/QueryStatus";
import { api } from "../lib/api";
import { CLASS_ORDER } from "../lib/format";

export default function CarsPage() {
  const cars = useQuery({ queryKey: ["cars"], queryFn: api.cars });

  return (
    <>
      <h1 className="display text-6xl sm:text-7xl">Auto</h1>
      {!cars.data ? (
        <div className="mt-8">
          <QueryStatus query={cars} />
        </div>
      ) : (
        // Colonne a scorrimento: le classi con poche auto si impilano invece di lasciare buchi accanto alle Hypercar
        <div className="mt-10 gap-x-8 md:columns-2">
          {CLASS_ORDER.map((carClass) => {
            const inClass = cars.data.filter((car) => car.class === carClass);
            if (inClass.length === 0) return null;
            return (
              <section key={carClass} className="mb-10 break-inside-avoid">
                <h2 className="mb-3 flex items-center gap-3">
                  <ClassChip carClass={carClass} size="lg" />
                  <span className="text-sm text-mist">{inClass.length} auto</span>
                </h2>
                <ul className="border-t border-line">
                  {inClass.map((car) => (
                    <li key={car.id} className="flex items-center justify-between gap-3 border-b border-line py-3">
                      <span>
                        <span className="font-semibold">{car.manufacturer}</span>{" "}
                        <span className="text-mist">{car.model}</span>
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
