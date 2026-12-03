import { useLayoutEffect, useRef, useState } from "react";

export type IndicatorBox = { x: number; y: number; width: number; height: number };

// Misura il link attivo (aria-current="page") rispetto al contenitore, che deve essere position: relative.
// Un solo indicatore disegnato con queste misure scorre da un link all'altro invece di saltare.
export function useActiveIndicator<T extends HTMLElement>(activeKey: string | undefined) {
  const containerRef = useRef<T>(null);
  const [box, setBox] = useState<IndicatorBox | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => {
      const active = container.querySelector<HTMLElement>('[aria-current="page"]');
      setBox(
        active ? { x: active.offsetLeft, y: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight } : null,
      );
    };
    measure();
    // Le misure cambiano anche dopo: quando arrivano i font web e quando i link vanno a capo
    let current = true;
    void document.fonts.ready.then(() => current && measure());
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => {
      current = false;
      observer.disconnect();
    };
  }, [activeKey]);

  return [containerRef, box] as const;
}
