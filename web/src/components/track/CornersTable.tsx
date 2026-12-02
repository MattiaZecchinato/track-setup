import type { Corner, CornerRef } from "../../lib/types";

const dash = "–";

function brakeLabel(ref: CornerRef): string {
  if (ref.brakeMarker) return ref.brakeMarker;
  return ref.brakePointM != null ? `${ref.brakePointM} m` : dash;
}

function Gear({ value }: { value: number | null | undefined }) {
  return <span className="display text-3xl tabular-nums">{value ?? dash}</span>;
}

export default function CornersTable({ corners, refs }: { corners: Corner[]; refs: CornerRef[] }) {
  if (corners.length === 0) {
    return (
      <p className="max-w-prose text-mist">
        Le curve di questo layout non sono ancora state inserite. Arriveranno con l'import della telemetria.
      </p>
    );
  }

  // Più riferimenti per curva (asciutto/bagnato): in tabella si mostra l'asciutto se c'è
  const refByCorner = new Map<number, CornerRef>();
  for (const ref of refs) {
    const current = refByCorner.get(ref.cornerId);
    if (!current || (current.condition !== "dry" && ref.condition === "dry")) refByCorner.set(ref.cornerId, ref);
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[52rem] text-left">
        <thead className="text-sm text-mist">
          <tr className="border-b border-line">
            <th scope="col" className="py-3 pr-4 font-normal">Curva</th>
            <th scope="col" className="py-3 pr-4 font-normal">Frenata</th>
            <th scope="col" className="py-3 pr-4 font-normal">Pressione</th>
            <th scope="col" className="py-3 pr-4 text-center font-normal">Marcia in ingresso</th>
            <th scope="col" className="py-3 pr-4 text-center font-normal">Marcia minima</th>
            <th scope="col" className="py-3 pr-4 text-center font-normal">Marcia in uscita</th>
            <th scope="col" className="py-3 pr-4 font-normal">Velocità minima</th>
            <th scope="col" className="py-3 font-normal">Gas</th>
          </tr>
        </thead>
        <tbody>
          {corners.map((corner) => {
            const ref = refByCorner.get(corner.id);
            return (
              <tr key={corner.id} className="border-b border-line/60 hover:bg-night-2">
                <th scope="row" className="py-3 pr-4 text-left font-normal">
                  <span className="display mr-3 text-3xl text-mist tabular-nums">{corner.number}</span>
                  <span className="font-semibold">{corner.name ?? `Curva ${corner.number}`}</span>
                </th>
                <td className="py-3 pr-4">{ref ? brakeLabel(ref) : dash}</td>
                <td className="py-3 pr-4 tabular-nums">
                  {ref?.brakePressurePct != null ? `${ref.brakePressurePct}%` : dash}
                </td>
                <td className="py-3 pr-4 text-center"><Gear value={ref?.entryGear} /></td>
                <td className="py-3 pr-4 text-center"><Gear value={ref?.minGear} /></td>
                <td className="py-3 pr-4 text-center"><Gear value={ref?.exitGear} /></td>
                <td className="py-3 pr-4 tabular-nums">
                  {ref?.minSpeedKph != null ? `${Math.round(ref.minSpeedKph)} km/h` : dash}
                </td>
                <td className="py-3 tabular-nums">{ref?.throttleOnM != null ? `${ref.throttleOnM} m` : dash}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
