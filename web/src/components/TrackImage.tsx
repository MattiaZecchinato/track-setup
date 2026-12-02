import { useState } from "react";

// Le immagini sono statiche in public/tracks (npm run tracks:images); non tutti i circuiti ce l'hanno
export default function TrackImage({ slug, name, className = "" }: { slug: string; name: string; className?: string }) {
  const [missing, setMissing] = useState(false);

  if (missing) {
    return (
      <div className={`grid place-items-center rounded bg-zinc-900 text-sm text-zinc-500 ${className}`}>
        Immagine non disponibile
      </div>
    );
  }
  return (
    <img
      src={`/tracks/${slug}.svg`}
      alt={`Tracciato di ${name}`}
      onError={() => setMissing(true)}
      className={`w-full object-contain ${className}`}
    />
  );
}
