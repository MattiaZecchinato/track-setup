import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import QueryStatus from "../components/QueryStatus";
import Select from "../components/Select";
import TrackImage from "../components/TrackImage";
import CarSelect from "../components/track/CarSelect";
import CornersTable from "../components/track/CornersTable";
import LapTimesTable from "../components/track/LapTimesTable";
import MyLaps from "../components/track/MyLaps";
import SetupList from "../components/track/SetupList";
import TrackViewer, { preloadTrackScene } from "../components/track/TrackViewer";
import { api } from "../lib/api";
import { countryName, formatKm } from "../lib/format";

export default function TrackDetailPage() {
  const { slug = "" } = useParams();
  const track = useQuery({ queryKey: ["track", slug], queryFn: () => api.track(slug) });
  const cars = useQuery({ queryKey: ["cars"], queryFn: api.cars });
  const [layoutId, setLayoutId] = useState<number | null>(null);
  const [carVersionId, setCarVersionId] = useState<number | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  // La vista 3D sta nell'URL: il tasto indietro la chiude e il link si può condividere
  const viewerOpen = searchParams.get("vista") === "3d";
  // Aperta dalla pagina si torna indietro nella cronologia; da link diretto ("default") si toglie il parametro
  const closeViewer = () => (location.key === "default" ? setSearchParams({}, { replace: true }) : navigate(-1));

  const layout = track.data?.layouts.find((l) => l.id === layoutId) ?? track.data?.layouts[0];
  // File del tracciato (2D e 3D) del layout scelto: il principale ha il nome del circuito
  const asset = layout && !layout.isDefault ? `${slug}.${layout.slug}` : slug;
  const preloadViewer = () => {
    void queryClient.prefetchQuery({ queryKey: ["track-model", asset], queryFn: () => api.trackModel(asset), staleTime: Infinity });
    preloadTrackScene();
  };
  const ready = layout != null && carVersionId != null;
  const refs = useQuery({
    queryKey: ["corner-refs", layout?.id, carVersionId],
    queryFn: () => api.cornerRefs(layout!.id, carVersionId!),
    enabled: ready,
  });
  const setups = useQuery({
    queryKey: ["setups", layout?.id, carVersionId],
    queryFn: () => api.setups(layout!.id, carVersionId!),
    enabled: ready,
  });
  const laps = useQuery({
    queryKey: ["lap-times", layout?.id, carVersionId],
    queryFn: () => api.lapTimes(layout!.id, carVersionId!),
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
        <TrackImage
          // Cambiando layout cambia il file: la chiave azzera lo stato "immagine mancante"
          key={asset}
          ref={imageRef}
          asset={asset}
          name={track.data.name}
          to={{ search: "?vista=3d" }}
          onIntent={preloadViewer}
          className="max-h-96"
        />
      </header>

      {layout && (
        <TrackViewer
          open={viewerOpen}
          asset={asset}
          name={track.data.name}
          layout={layout}
          originRef={imageRef}
          onClose={closeViewer}
        />
      )}

      <div className="mt-12 flex flex-wrap items-end gap-6 border-y border-line py-6">
        {track.data.layouts.length > 1 && (
          <Select
            label="Layout"
            value={layout?.id}
            onChange={setLayoutId}
            options={track.data.layouts.map((l) => ({ value: l.id, label: l.name }))}
          />
        )}
        {cars.data ? <CarSelect cars={cars.data} value={carVersionId} onChange={setCarVersionId} /> : <QueryStatus query={cars} />}
      </div>

      {/* Tutte le auto guidate su questo layout: non dipende dall'auto scelta sopra */}
      {layout && cars.data && (
        <section className="mt-12">
          <h2 className="display mb-5 text-4xl">I miei tempi</h2>
          <MyLaps layoutId={layout.id} cars={cars.data} />
        </section>
      )}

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
            <h2 className="display mb-5 text-4xl">Tempi di riferimento</h2>
            {laps.data ? <LapTimesTable laps={laps.data} /> : <QueryStatus query={laps} />}
          </section>
        </div>
      )}
    </>
  );
}
