import { useState, type Ref } from "react";
import { Link, type To } from "react-router-dom";

type Props = {
  // Nome del file del tracciato in public/tracks: il circuito, o circuito.layout per i layout non principali
  asset: string;
  name: string;
  className?: string;
  // Con `to` l'immagine apre la vista 3D e mantiene le proporzioni del disegno, da cui parte la transizione
  to?: To;
  onIntent?: () => void;
  ref?: Ref<HTMLImageElement>;
};

// Le immagini sono statiche in public/tracks (npm run tracks:images); non tutti i circuiti ce l'hanno
export default function TrackImage({ asset, name, className = "", to, onIntent, ref }: Props) {
  const [missing, setMissing] = useState(false);

  if (missing) {
    return (
      // Nella pagina del circuito il className regola solo l'altezza massima: il riquadro prende le proporzioni da sé
      <div
        className={`grid place-items-center border border-dashed border-line text-sm text-mist ${to ? "aspect-[4/3] w-full" : ""} ${className}`}
      >
        Tracciato non ancora disponibile
      </div>
    );
  }

  const image = (
    <img
      ref={ref}
      src={`/tracks/${asset}.svg`}
      alt={`Tracciato di ${name}`}
      onError={() => setMissing(true)}
      className={to ? `max-w-full ${className}` : `w-full object-contain ${className}`}
    />
  );
  if (!to) return image;

  return (
    <Link
      to={to}
      onPointerEnter={onIntent}
      onFocus={onIntent}
      className="group relative mx-auto block w-fit"
    >
      {image}
      <span className="skew absolute right-0 bottom-0 bg-signal px-3 py-1.5 text-sm font-semibold transition-colors group-hover:bg-flame">
        <span>Apri in 3D</span>
      </span>
    </Link>
  );
}
