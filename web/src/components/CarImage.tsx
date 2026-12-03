import { useState } from "react";

// Render del menu di LMU, stessa inquadratura per tutte (npm run cars:sync); un'auto nuova può non averlo ancora
export default function CarImage({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  // Si ricorda quale src è fallito: cambiando stagione la foto nuova va riprovata
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return (
      <div className={`grid aspect-[5/2] place-items-center border border-dashed border-line text-sm text-mist ${className}`}>
        Foto non ancora disponibile
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={1000}
      height={400}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={`aspect-[5/2] w-full object-contain ${className}`}
    />
  );
}
