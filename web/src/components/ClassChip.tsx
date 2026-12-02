import { CLASS_LABEL } from "../lib/format";
import type { CarClass } from "../lib/types";

// Stringhe complete: Tailwind genera solo le classi che trova scritte per intero
const CLASS_BG: Record<CarClass, string> = {
  hypercar: "bg-hypercar",
  lmp2: "bg-lmp2",
  lmp3: "bg-lmp3",
  lmgt3: "bg-lmgt3",
  lmgte: "bg-lmgte",
};

export default function ClassChip({ carClass, size = "md" }: { carClass: CarClass; size?: "md" | "lg" }) {
  const sizing = size === "lg" ? "px-3 py-1 text-xl" : "px-2 py-0.5 text-sm";
  return (
    <span className={`skew inline-block ${CLASS_BG[carClass]} ${sizing}`}>
      <span className="display text-night">{CLASS_LABEL[carClass]}</span>
    </span>
  );
}
