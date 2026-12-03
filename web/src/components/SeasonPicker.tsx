import { Link } from "react-router-dom";
import { useActiveIndicator } from "../lib/useActiveIndicator";
import { SERIES_LABEL, SERIES_ORDER, type Season } from "../lib/seasons";

// La stagione sta nell'URL (?stagione=wec-2026): il link si può condividere e la pagina auto torna alla stessa
export default function SeasonPicker({ seasons, current }: { seasons: Season[]; current: string }) {
  const [navRef, indicator] = useActiveIndicator<HTMLElement>(current);

  return (
    // isolate + z-index: l'indicatore rosso passa sopra gli sfondi dei bottoni ma sotto i testi
    <nav ref={navRef} aria-label="Stagione" className="relative isolate flex flex-wrap gap-x-10 gap-y-4">
      {indicator && (
        <span
          aria-hidden
          className="absolute top-0 left-0 z-1 bg-signal transition-transform duration-250 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none"
          style={{
            width: indicator.width,
            height: indicator.height,
            transform: `translate(${indicator.x}px, ${indicator.y}px) skewX(-12deg)`,
          }}
        />
      )}
      {SERIES_ORDER.map((series) => {
        const inSeries = seasons.filter((season) => season.series === series);
        if (inSeries.length === 0) return null;
        return (
          <div key={series} className="flex items-center gap-3">
            <span className="display relative z-2 text-2xl text-mist">{SERIES_LABEL[series]}</span>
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
                      // Lo sfondo inclinato è nel ::before e non sul link: col transform sul link testo e sfondo
                      // finirebbero nello stesso livello e l'indicatore non potrebbe passare in mezzo
                      className={`relative inline-block px-3 py-2.5 font-semibold tabular-nums transition-colors before:absolute before:inset-0 before:-skew-x-12 before:bg-night-2 before:transition-colors sm:py-1 ${
                        active ? "text-white" : "text-mist hover:text-white hover:before:bg-night-3"
                      }`}
                    >
                      <span className="relative z-2">{season.year}</span>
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
