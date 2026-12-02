import { CONDITION_LABEL, formatLapTime } from "../../lib/format";
import type { LapTime } from "../../lib/types";

const dash = "–";
const sector = (ms: number | null) => (ms != null ? formatLapTime(ms) : dash);

export default function LapTimesTable({ laps }: { laps: LapTime[] }) {
  if (laps.length === 0) {
    return <p className="text-zinc-400">Nessun tempo registrato.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-zinc-400">
          <tr className="border-b border-zinc-800">
            <th className="py-2 pr-3 font-medium">Tempo</th>
            <th className="py-2 pr-3 font-medium">S1</th>
            <th className="py-2 pr-3 font-medium">S2</th>
            <th className="py-2 pr-3 font-medium">S3</th>
            <th className="py-2 pr-3 font-medium">V max</th>
            <th className="py-2 pr-3 font-medium">Condizioni</th>
            <th className="py-2 pr-3 font-medium">Versione</th>
          </tr>
        </thead>
        <tbody>
          {laps.map((lap) => (
            <tr key={lap.id} className="border-b border-zinc-900 tabular-nums">
              <td className="py-2 pr-3 font-medium">{formatLapTime(lap.lapTimeMs)}</td>
              <td className="py-2 pr-3">{sector(lap.sector1Ms)}</td>
              <td className="py-2 pr-3">{sector(lap.sector2Ms)}</td>
              <td className="py-2 pr-3">{sector(lap.sector3Ms)}</td>
              <td className="py-2 pr-3">{lap.topSpeedKph != null ? `${Math.round(lap.topSpeedKph)} km/h` : dash}</td>
              <td className="py-2 pr-3">{CONDITION_LABEL[lap.condition]}</td>
              <td className="py-2 pr-3">{lap.gameVersion ?? dash}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
