import { CONDITION_LABEL, formatLapTime } from "../../lib/format";
import type { LapTime } from "../../lib/types";

const dash = "–";
const sector = (ms: number | null) => (ms != null ? formatLapTime(ms) : dash);

export default function LapTimesTable({ laps }: { laps: LapTime[] }) {
  if (laps.length === 0) {
    return <p className="max-w-prose text-mist">Nessun tempo registrato per quest'auto su questo tracciato.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-left">
        <thead className="text-sm text-mist">
          <tr className="border-b border-line">
            <th scope="col" className="py-3 pr-4 font-normal">Tempo</th>
            <th scope="col" className="py-3 pr-4 font-normal">Settore 1</th>
            <th scope="col" className="py-3 pr-4 font-normal">Settore 2</th>
            <th scope="col" className="py-3 pr-4 font-normal">Settore 3</th>
            <th scope="col" className="py-3 pr-4 font-normal">Velocità massima</th>
            <th scope="col" className="py-3 pr-4 font-normal">Condizioni</th>
            <th scope="col" className="py-3 font-normal">Versione</th>
          </tr>
        </thead>
        <tbody>
          {laps.map((lap, i) => (
            <tr key={lap.id} className="border-b border-line/60 tabular-nums hover:bg-night-2">
              {/* La lista arriva già ordinata: il primo è il giro più veloce, viola come nei monitor tempi */}
              <th scope="row" className={`display py-3 pr-4 text-left text-3xl ${i === 0 ? "text-purple" : ""}`}>
                {formatLapTime(lap.lapTimeMs)}
              </th>
              <td className="py-3 pr-4">{sector(lap.sector1Ms)}</td>
              <td className="py-3 pr-4">{sector(lap.sector2Ms)}</td>
              <td className="py-3 pr-4">{sector(lap.sector3Ms)}</td>
              <td className="py-3 pr-4">{lap.topSpeedKph != null ? `${Math.round(lap.topSpeedKph)} km/h` : dash}</td>
              <td className="py-3 pr-4">{CONDITION_LABEL[lap.condition]}</td>
              <td className="py-3">{lap.gameVersion ?? dash}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
