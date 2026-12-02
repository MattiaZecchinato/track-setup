import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import DlcBadge from "../components/DlcBadge";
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
      <Link to="/circuiti" className="text-sm text-zinc-400 hover:text-zinc-200">
        ← Circuiti
      </Link>

      <header className="mt-2 grid gap-6 md:grid-cols-[1fr_320px]">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{track.data.name}</h1>
            {track.data.dlcPack && <DlcBadge pack={track.data.dlcPack} />}
          </div>
          <p className="text-zinc-400">
            {countryName(track.data.country)}
            {layout?.lengthM != null && ` · ${formatKm(layout.lengthM)}`}
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-4">
            {track.data.layouts.length > 1 && (
              <label className="grid gap-1 text-sm">
                <span className="text-zinc-400">Layout</span>
                <select
                  value={layout?.id}
                  onChange={(e) => setLayoutId(Number(e.target.value))}
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5"
                >
                  {track.data.layouts.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {cars.data ? (
              <CarSelect cars={cars.data} value={carId} onChange={setCarId} />
            ) : (
              <QueryStatus query={cars} />
            )}
          </div>
        </div>
        <TrackImage slug={track.data.slug} name={track.data.name} className="h-48" />
      </header>

      {!ready ? (
        <p className="mt-8 text-zinc-400">Scegli un'auto per vedere frenate, marce, setup e tempi.</p>
      ) : (
        <div className="mt-8 grid gap-10">
          <section>
            <h2 className="mb-3 text-lg font-semibold">Curve</h2>
            {refs.data ? <CornersTable corners={layout.corners} refs={refs.data} /> : <QueryStatus query={refs} />}
          </section>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Setup</h2>
            {setups.data ? <SetupList setups={setups.data} /> : <QueryStatus query={setups} />}
          </section>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Tempi</h2>
            {laps.data ? <LapTimesTable laps={laps.data} /> : <QueryStatus query={laps} />}
          </section>
        </div>
      )}
    </>
  );
}
