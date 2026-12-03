import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import QueryStatus from "../components/QueryStatus";
import TrackImage from "../components/TrackImage";
import { api } from "../lib/api";
import { countryName, formatKm } from "../lib/format";
import type { Track } from "../lib/types";

function TrackTile({ track }: { track: Track }) {
  const length = track.layouts[0]?.lengthM;
  return (
    <Link
      to={`/circuiti/${track.slug}`}
      className="group flex h-full flex-col border border-line bg-night-2 p-5 transition-colors hover:border-signal"
    >
      <TrackImage asset={track.slug} name={track.name} className="aspect-[4/3]" />
      <h3 className="display mt-5 text-3xl group-hover:text-signal">{track.name}</h3>
      <div className="mt-auto flex items-baseline justify-between gap-3 pt-3 text-sm text-mist">
        <span>{countryName(track.country)}</span>
        {length != null && <span className="tabular-nums">{formatKm(length)}</span>}
      </div>
      {track.dlcPack && <p className="mt-1 text-sm text-flame">{track.dlcPack}</p>}
    </Link>
  );
}

function TrackGrid({ title, tracks }: { title: string; tracks: Track[] }) {
  if (tracks.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 flex items-baseline gap-3 text-lg font-semibold">
        {title}
        <span className="text-sm font-normal text-mist">{tracks.length}</span>
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tracks.map((track) => (
          <li key={track.id}>
            <TrackTile track={track} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function TracksPage() {
  const tracks = useQuery({ queryKey: ["tracks"], queryFn: api.tracks });

  return (
    <>
      <h1 className="display text-6xl sm:text-7xl">Circuiti</h1>
      {!tracks.data ? (
        <div className="mt-8">
          <QueryStatus query={tracks} />
        </div>
      ) : tracks.data.length === 0 ? (
        <p className="mt-8 text-mist">Il database è vuoto: lancia npm run db:seed per caricare circuiti e auto.</p>
      ) : (
        <>
          <TrackGrid title="Gioco base" tracks={tracks.data.filter((t) => !t.dlcPack)} />
          <TrackGrid title="DLC" tracks={tracks.data.filter((t) => t.dlcPack)} />
        </>
      )}
    </>
  );
}
