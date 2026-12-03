import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import CarImage from "../components/CarImage";
import ClassChip from "../components/ClassChip";
import QueryStatus from "../components/QueryStatus";
import SeasonPicker from "../components/SeasonPicker";
import { api } from "../lib/api";
import { compareSeasons, listSeasons, seasonOf, versionImage, versionModel } from "../lib/seasons";

export default function CarDetailPage() {
  const { slug = "" } = useParams();
  const [searchParams] = useSearchParams();
  // Stessa query della lista: le auto sono poche, non serve un endpoint per la singola
  const cars = useQuery({ queryKey: ["cars"], queryFn: api.cars });

  if (!cars.data) return <QueryStatus query={cars} />;

  const car = cars.data.find((c) => c.slug === slug);
  const versions = car ? [...car.versions].sort((a, b) => compareSeasons(seasonOf(a), seasonOf(b))) : [];
  const version = versions.find((v) => seasonOf(v).key === searchParams.get("stagione")) ?? versions[0];

  if (!car || !version) {
    return (
      <>
        <Link to="/auto" className="text-sm text-mist hover:text-white">
          ← Tutte le auto
        </Link>
        <p className="mt-8 text-mist">Auto non trovata.</p>
      </>
    );
  }

  const season = seasonOf(version);
  const model = versionModel(car, version);

  return (
    <>
      <Link to={`/auto?stagione=${season.key}`} className="text-sm text-mist hover:text-white">
        ← Auto {season.label}
      </Link>

      <header className="mt-6 grid items-center gap-8 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <ClassChip carClass={car.class} size="lg" />
          <h1 className="display display-outline mt-5 text-[clamp(3rem,7vw,6rem)] leading-[0.85]">
            {car.manufacturer}
            <br />
            {model}
          </h1>
          <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-4">
            <div>
              <dt className="text-sm text-mist">Stagione</dt>
              <dd className="display mt-1 text-3xl">{season.label}</dd>
            </div>
            <div>
              <dt className="text-sm text-mist">Contenuto</dt>
              <dd className={`display mt-1 text-3xl ${version.dlcPack ? "text-flame" : ""}`}>
                {version.dlcPack ?? "Gioco base"}
              </dd>
            </div>
          </dl>
        </div>
        <CarImage src={versionImage(car, version)} alt={`${car.manufacturer} ${model}, ${season.label}`} />
      </header>

      <section className="mt-12 border-y border-line py-6">
        <h2 className="mb-4 text-sm text-mist">Stagioni nel gioco</h2>
        <SeasonPicker seasons={listSeasons(car.versions)} current={season.key} />
      </section>

      <p className="mt-10 max-w-prose text-lg text-mist">
        Setup, tempi e punti di frenata di questa versione si trovano nella pagina di ogni{" "}
        <Link to="/circuiti" className="text-white underline decoration-signal underline-offset-4 hover:text-signal">
          circuito
        </Link>
        , scegliendo stagione e auto.
      </p>
    </>
  );
}
