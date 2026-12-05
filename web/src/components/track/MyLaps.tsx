import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../../lib/api";
import { MINE, useMe } from "../../lib/auth";
import { CLASS_ORDER, formatDateTime, formatLapTime, SESSION_LABEL } from "../../lib/format";
import { seasonOf, versionModel } from "../../lib/seasons";
import type { Car, CarVersion, MyLap } from "../../lib/types";
import ClassChip from "../ClassChip";
import QueryStatus from "../QueryStatus";

const dash = "–";
const time = (ms: number | null) => (ms != null ? formatLapTime(ms) : dash);
// Viola = il migliore, come nei monitor tempi
const purple = (isBest: boolean) => (isBest ? "text-purple" : "");

type Group = { car: Car; version: CarVersion; laps: MyLap[]; best: MyLap };

const minOf = (values: (number | null)[]) => {
  const present = values.filter((v) => v != null);
  return present.length > 0 ? Math.min(...present) : null;
};

function LapHistory({ id, laps, best }: { id: string; laps: MyLap[]; best: MyLap }) {
  const bestSectors = [
    minOf(laps.map((l) => l.sector1Ms)),
    minOf(laps.map((l) => l.sector2Ms)),
    minOf(laps.map((l) => l.sector3Ms)),
  ];
  return (
    <table id={id} className="w-full text-left text-sm">
      <thead className="text-mist">
        <tr className="border-b border-line">
          <th scope="col" className="py-2.5 pr-4 pl-4 font-normal">Data</th>
          <th scope="col" className="py-2.5 pr-4 font-normal">Sessione</th>
          <th scope="col" className="py-2.5 pr-4 font-normal">Giro</th>
          <th scope="col" className="py-2.5 pr-4 font-normal">Tempo</th>
          <th scope="col" className="py-2.5 pr-4 font-normal">S1</th>
          <th scope="col" className="py-2.5 pr-4 font-normal">S2</th>
          <th scope="col" className="py-2.5 pr-4 font-normal">S3</th>
          <th scope="col" className="py-2.5 pr-4 font-normal">Vel. max</th>
          <th scope="col" className="py-2.5 pr-4 font-normal">Gomme</th>
        </tr>
      </thead>
      <tbody>
        {laps.map((lap) => (
          <tr key={lap.id} className="border-b border-line/60 tabular-nums last:border-b-0">
            <td className="py-2 pr-4 pl-4 whitespace-nowrap text-mist">{formatDateTime(lap.recordedAt)}</td>
            <td className="py-2 pr-4">{SESSION_LABEL[lap.sessionType]}</td>
            <td className="py-2 pr-4">{lap.lapNumber ?? dash}</td>
            <th scope="row" className={`py-2 pr-4 text-left font-semibold ${purple(lap.id === best.id)}`}>
              {formatLapTime(lap.lapTimeMs)}
            </th>
            {[lap.sector1Ms, lap.sector2Ms, lap.sector3Ms].map((ms, i) => (
              <td key={i} className={`py-2 pr-4 ${purple(ms != null && ms === bestSectors[i])}`}>
                {time(ms)}
              </td>
            ))}
            <td className="py-2 pr-4">{lap.topSpeedKph != null ? `${Math.round(lap.topSpeedKph)} km/h` : dash}</td>
            <td className="py-2 pr-4">{lap.tyreCompound ?? dash}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CarGroup({ group, bestInClass, defaultOpen }: { group: Group; bestInClass: boolean; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const historyId = useId();
  const { car, version, laps, best } = group;
  return (
    <tbody className="border-b border-line">
      <tr className="tabular-nums">
        <th scope="row" className="py-3 pr-4 text-left font-normal">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <ClassChip carClass={car.class} />
            <span className="font-semibold">
              {car.manufacturer} {versionModel(car, version)}
            </span>
            <span className="text-sm text-mist">{seasonOf(version).label}</span>
          </span>
        </th>
        <td className={`display py-3 pr-4 text-3xl ${purple(bestInClass)}`}>{formatLapTime(best.lapTimeMs)}</td>
        <td className="py-3 pr-4">{time(best.sector1Ms)}</td>
        <td className="py-3 pr-4">{time(best.sector2Ms)}</td>
        <td className="py-3 pr-4">{time(best.sector3Ms)}</td>
        <td className="py-3 pr-4 text-mist">{formatDateTime(laps[0].recordedAt)}</td>
        <td className="py-3 text-right">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={historyId}
            onClick={() => setOpen(!open)}
            className="inline-flex min-h-11 items-center gap-2 border border-line px-3 text-sm font-semibold whitespace-nowrap transition-colors hover:border-white"
          >
            {laps.length} {laps.length === 1 ? "giro" : "giri"}
            <svg
              aria-hidden
              viewBox="0 0 12 8"
              className={`h-2 w-3 text-mist transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
            >
              <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
            </svg>
          </button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={7} className="bg-night-2 p-0 pb-2">
            <LapHistory id={historyId} laps={laps} best={best} />
          </td>
        </tr>
      )}
    </tbody>
  );
}

function groupByCar(laps: MyLap[], cars: Car[]): Group[] {
  const versions = new Map(cars.flatMap((car) => car.versions.map((version) => [version.id, { car, version }])));
  const groups = new Map<number, Group>();
  for (const lap of laps) {
    const entry = versions.get(lap.carVersionId);
    if (!entry) continue;
    const group = groups.get(lap.carVersionId) ?? { ...entry, laps: [], best: lap };
    group.laps.push(lap);
    if (lap.lapTimeMs < group.best.lapTimeMs) group.best = lap;
    groups.set(lap.carVersionId, group);
  }
  return [...groups.values()].sort(
    (a, b) => CLASS_ORDER.indexOf(a.car.class) - CLASS_ORDER.indexOf(b.car.class) || a.best.lapTimeMs - b.best.lapTimeMs,
  );
}

export default function MyLaps({ layoutId, cars }: { layoutId: number; cars: Car[] }) {
  const me = useMe();
  const { pathname, search } = useLocation();
  const laps = useQuery({
    queryKey: [MINE, "laps", layoutId],
    queryFn: () => api.myLaps(layoutId),
    enabled: Boolean(me.data),
    // Si torna qui dal gioco a fine sessione: è il momento in cui ci sono giri nuovi
    refetchOnWindowFocus: true,
  });

  if (me.isPending) return null;
  if (!me.data) {
    return (
      <p className="max-w-prose text-mist">
        <Link
          to={`/accedi?da=${encodeURIComponent(pathname + search)}`}
          className="font-semibold text-white underline decoration-signal underline-offset-4 hover:text-signal"
        >
          Accedi
        </Link>{" "}
        per vedere i tuoi giri su questo tracciato.
      </p>
    );
  }
  if (!laps.data) return <QueryStatus query={laps} />;

  const groups = groupByCar(laps.data, cars);
  if (groups.length === 0) {
    return (
      <p className="max-w-prose text-mist">
        Nessun tuo giro su questo layout. I giri arrivano da LMU a fine sessione, se il nome pilota nel{" "}
        <Link to="/profilo" className="font-semibold text-white underline decoration-signal underline-offset-4 hover:text-signal">
          Profilo
        </Link>{" "}
        è quello che usi in gioco.
      </p>
    );
  }

  // Il viola va al più veloce di ogni classe: tra una Hypercar e una GT3 il confronto non ha senso
  const classBest = new Map<Car["class"], number>();
  for (const group of groups) {
    if (!classBest.has(group.car.class)) classBest.set(group.car.class, group.best.lapTimeMs);
  }

  return (
    // relative: il testo sr-only dell'ultima colonna è assoluto e senza questo farebbe scorrere tutta la pagina
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-208 text-left">
        <thead className="text-sm text-mist">
          <tr className="border-b border-line">
            <th scope="col" className="py-3 pr-4 font-normal">Auto</th>
            <th scope="col" className="py-3 pr-4 font-normal">Migliore</th>
            <th scope="col" className="py-3 pr-4 font-normal">S1</th>
            <th scope="col" className="py-3 pr-4 font-normal">S2</th>
            <th scope="col" className="py-3 pr-4 font-normal">S3</th>
            <th scope="col" className="py-3 pr-4 font-normal">Ultimo giro</th>
            <th scope="col" className="py-3 text-right font-normal">
              <span className="sr-only">Storico dei giri</span>
            </th>
          </tr>
        </thead>
        {groups.map((group) => (
          <CarGroup
            key={group.version.id}
            group={group}
            bestInClass={classBest.get(group.car.class) === group.best.lapTimeMs}
            defaultOpen={groups.length === 1}
          />
        ))}
      </table>
    </div>
  );
}
