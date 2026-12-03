import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import CarImage from "../components/CarImage";
import ClassChip from "../components/ClassChip";
import DlcBadge from "../components/DlcBadge";
import QueryStatus from "../components/QueryStatus";
import SeasonPicker from "../components/SeasonPicker";
import { api } from "../lib/api";
import { CLASS_ORDER } from "../lib/format";
import { listSeasons, versionImage, versionIn, versionModel, type Season } from "../lib/seasons";
import type { Car, CarVersion } from "../lib/types";

function CarTile({ car, version, season }: { car: Car; version: CarVersion; season: Season }) {
  const model = versionModel(car, version);
  return (
    <Link
      to={`/auto/${car.slug}?stagione=${season.key}`}
      className="group flex h-full flex-col border border-line bg-night-2 p-4 transition-colors hover:border-signal"
    >
      <CarImage src={versionImage(car, version)} alt={`${car.manufacturer} ${model}`} />
      <div className="mt-3 flex items-start justify-between gap-3">
        <p>
          <span className="block font-semibold group-hover:text-signal">{car.manufacturer}</span>
          <span className="text-mist">{model}</span>
        </p>
        {version.dlcPack && <DlcBadge pack={version.dlcPack} />}
      </div>
    </Link>
  );
}

function SeasonCars({ cars, season }: { cars: Car[]; season: Season }) {
  return CLASS_ORDER.map((carClass) => {
    const entries = cars
      .filter((car) => car.class === carClass)
      .flatMap((car) => {
        const version = versionIn(car, season.key);
        return version ? [{ car, version }] : [];
      });
    if (entries.length === 0) return null;
    return (
      <section key={carClass} className="mt-10">
        <h2 className="mb-4 flex items-center gap-3">
          <ClassChip carClass={carClass} size="lg" />
          <span className="text-sm text-mist">{entries.length} auto</span>
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {entries.map(({ car, version }) => (
            <li key={version.id}>
              <CarTile car={car} version={version} season={season} />
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

export default function CarsPage() {
  const cars = useQuery({ queryKey: ["cars"], queryFn: api.cars });
  const [searchParams] = useSearchParams();

  const seasons = cars.data ? listSeasons(cars.data.flatMap((car) => car.versions)) : [];
  const season = seasons.find((s) => s.key === searchParams.get("stagione")) ?? seasons[0];

  return (
    <>
      <h1 className="display text-6xl sm:text-7xl">Auto</h1>
      {!cars.data ? (
        <div className="mt-8">
          <QueryStatus query={cars} />
        </div>
      ) : !season ? (
        <p className="mt-8 text-mist">Il database è vuoto: lancia npm run db:seed per caricare circuiti e auto.</p>
      ) : (
        <>
          <div className="mt-8 border-y border-line py-5">
            <SeasonPicker seasons={seasons} current={season.key} />
          </div>
          <SeasonCars cars={cars.data} season={season} />
        </>
      )}
    </>
  );
}
