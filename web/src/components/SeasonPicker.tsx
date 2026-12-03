import { Link } from "react-router-dom";
import { SERIES_LABEL, SERIES_ORDER, type Season } from "../lib/seasons";

// La stagione sta nell'URL (?stagione=wec-2026): il link si può condividere e la pagina auto torna alla stessa
export default function SeasonPicker({ seasons, current }: { seasons: Season[]; current: string }) {
  return (
    <nav aria-label="Stagione" className="flex flex-wrap gap-x-10 gap-y-4">
      {SERIES_ORDER.map((series) => {
        const inSeries = seasons.filter((season) => season.series === series);
        if (inSeries.length === 0) return null;
        return (
          <div key={series} className="flex items-center gap-3">
            <span className="display text-2xl text-mist">{SERIES_LABEL[series]}</span>
            <ul className="flex flex-wrap gap-2">
              {inSeries.map((season) => {
                const active = season.key === current;
                return (
                  <li key={season.key}>
                    <Link
                      to={{ search: `?stagione=${season.key}` }}
                      replace
                      aria-current={active ? "page" : undefined}
                      aria-label={season.label}
                      className={`skew inline-block px-3 py-2.5 font-semibold tabular-nums transition-colors sm:py-1 ${
                        active ? "bg-signal" : "bg-night-2 text-mist hover:bg-night-3 hover:text-white"
                      }`}
                    >
                      <span>{season.year}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
