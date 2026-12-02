import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import DlcBadge from "../components/DlcBadge";
import QueryStatus from "../components/QueryStatus";
import TrackImage from "../components/TrackImage";
import { api } from "../lib/api";
import { countryName } from "../lib/format";

export default function TracksPage() {
  const tracks = useQuery({ queryKey: ["tracks"], queryFn: api.tracks });

  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Circuiti</h1>
      {!tracks.data ? (
        <QueryStatus query={tracks} />
      ) : tracks.data.length === 0 ? (
        <p className="text-zinc-400">Nessun circuito nel database: esegui npm run db:seed.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tracks.data.map((track) => (
            <li key={track.id}>
              <Link
                to={`/circuiti/${track.slug}`}
                className="block rounded-lg border border-zinc-800 p-4 hover:border-zinc-600"
              >
                <TrackImage slug={track.slug} name={track.name} className="h-40" />
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <h2 className="font-medium">{track.name}</h2>
                  {track.dlcPack && <DlcBadge pack={track.dlcPack} />}
                </div>
                <p className="text-sm text-zinc-400">
                  {countryName(track.country)} · {track.layouts.length} layout
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
