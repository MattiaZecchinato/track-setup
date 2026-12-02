import type { Corner, CornerRef } from "../../lib/types";

const dash = "–";

function brakeLabel(ref: CornerRef): string {
  if (ref.brakeMarker) return ref.brakeMarker;
  return ref.brakePointM != null ? `${ref.brakePointM} m` : dash;
}

function gearsLabel(ref: CornerRef): string {
  return [ref.entryGear, ref.minGear, ref.exitGear].map((g) => g ?? dash).join(" → ");
}

export default function CornersTable({ corners, refs }: { corners: Corner[]; refs: CornerRef[] }) {
  if (corners.length === 0) {
    return <p className="text-zinc-400">Nessuna curva inserita per questo layout.</p>;
  }

  // Più riferimenti per curva (asciutto/bagnato): in tabella si mostra l'asciutto se c'è
  const refByCorner = new Map<number, CornerRef>();
  for (const ref of refs) {
    const current = refByCorner.get(ref.cornerId);
    if (!current || (current.condition !== "dry" && ref.condition === "dry")) refByCorner.set(ref.cornerId, ref);
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-zinc-400">
          <tr className="border-b border-zinc-800">
            <th className="py-2 pr-3 font-medium">#</th>
            <th className="py-2 pr-3 font-medium">Curva</th>
            <th className="py-2 pr-3 font-medium">Frenata</th>
            <th className="py-2 pr-3 font-medium">Pressione</th>
            <th className="py-2 pr-3 font-medium">Marce (ingr → min → usc)</th>
            <th className="py-2 pr-3 font-medium">V min</th>
            <th className="py-2 pr-3 font-medium">Gas</th>
          </tr>
        </thead>
        <tbody>
          {corners.map((corner) => {
            const ref = refByCorner.get(corner.id);
            return (
              <tr key={corner.id} className="border-b border-zinc-900">
                <td className="py-2 pr-3 tabular-nums">{corner.number}</td>
                <td className="py-2 pr-3">{corner.name ?? dash}</td>
                <td className="py-2 pr-3">{ref ? brakeLabel(ref) : dash}</td>
                <td className="py-2 pr-3 tabular-nums">{ref?.brakePressurePct != null ? `${ref.brakePressurePct}%` : dash}</td>
                <td className="py-2 pr-3 tabular-nums">{ref ? gearsLabel(ref) : dash}</td>
                <td className="py-2 pr-3 tabular-nums">{ref?.minSpeedKph != null ? `${Math.round(ref.minSpeedKph)} km/h` : dash}</td>
                <td className="py-2 pr-3 tabular-nums">{ref?.throttleOnM != null ? `${ref.throttleOnM} m` : dash}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
