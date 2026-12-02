import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import QueryStatus from "../components/QueryStatus";
import TrackImage from "../components/TrackImage";
import CarSelect from "../components/track/CarSelect";
import CornersTable from "../components/track/CornersTable";
import LapTimesTable from "../components/track/LapTimesTable";
import SetupList from "../components/track/SetupList";
import { api } from "../lib/api";
import { countryName, formatKm } from "../lib/format";

export default function TrackDetailPage() {
  const { slug = "" } = useParams();
  const track = useQuery({ queryKey: ["track", slug], queryFn: () => api.track(slug) });
  const cars = useQuery({ queryKey: ["cars"], queryFn: api.cars });
  const [layoutId, setLayoutId] = useState<number | null>(null);
  const [carId, setCarId] = useState<number | null>(null);

  const layout = track.data?.layouts.find((l) => l.id === layoutId) ?? track.data?.layouts[0];
  const ready = layout != null && carId != null;
  const refs = useQuery({
    queryKey: ["corner-refs", layout?.id, carId],
    queryFn: () => api.cornerRefs(layout!.id, carId!),
    enabled: ready,
  });
  const setups = useQuery({
    queryKey: ["setups", layout?.id, carId],
    queryFn: () => api.setups(layout!.id, carId!),
    enabled: ready,
  });
  const laps = useQuery({
    queryKey: ["lap-times", layout?.id, carId],
    queryFn: () => api.lapTimes(layout!.id, carId!),
    enabled: ready,
  });

  if (!track.data) return <QueryStatus query={track} />;

  return (
    <>
      <Link to="/circuiti" className="text-sm text-mist hover:text-white">
        ← Tutti i circuiti
      </Link>

      <header className="mt-6 grid items-center gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <h1 className="display display-outline text-[clamp(3.25rem,8vw,7.5rem)] leading-[0.85]">
            {track.data.name}
          </h1>
          <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-4">
            <div>
              <dt className="text-sm text-mist">Paese</dt>
              <dd className="display mt-1 text-3xl">{countryName(track.data.country)}</dd>
            </div>
            {layout?.lengthM != null && (
              <div>
                <dt className="text-sm text-mist">Lunghezza</dt>
                <dd className="display mt-1 text-3xl tabular-nums">{formatKm(layout.lengthM)}</dd>
              </div>
            )}
            <div>
              <dt className="text-sm text-mist">Contenuto</dt>
              <dd className={`display mt-1 text-3xl ${track.data.dlcPack ? "text-flame" : ""}`}>
                {track.data.dlcPack ?? "Gioco base"}
              </dd>
            </div>
          </dl>
        </div>
        <TrackImage slug={track.data.slug} name={track.data.name} className="aspect-[4/3] max-h-96" />
      </header>

      <div className="mt-12 flex flex-wrap items-end gap-6 border-y border-line py-6">
        {track.data.layouts.length > 1 && (
          <label className="grid gap-1.5 text-sm">
            <span className="text-mist">Layout</span>
            <select value={layout?.id} onChange={(e) => setLayoutId(Number(e.target.value))} className="field">
              {track.data.layouts.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {cars.data ? <CarSelect cars={cars.data} value={carId} onChange={setCarId} /> : <QueryStatus query={cars} />}
      </div>

      {!ready ? (
        <p className="mt-10 max-w-prose text-lg text-mist">
          Scegli un'auto per vedere i punti di frenata, le marce curva per curva, i setup e i tempi su questo tracciato.
        </p>
      ) : (
        <div className="mt-12 grid gap-16">
          <section>
            <h2 className="display mb-5 text-4xl">Curve</h2>
            {refs.data ? <CornersTable corners={layout.corners} refs={refs.data} /> : <QueryStatus query={refs} />}
          </section>
          <section>
            <h2 className="display mb-5 text-4xl">Setup</h2>
            {setups.data ? <SetupList setups={setups.data} /> : <QueryStatus query={setups} />}
          </section>
          <section>
            <h2 className="display mb-5 text-4xl">Tempi</h2>
            {laps.data ? <LapTimesTable laps={laps.data} /> : <QueryStatus query={laps} />}
          </section>
        </div>
      )}
    </>
  );
}
