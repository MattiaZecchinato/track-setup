import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { MINE } from "../lib/auth";
import { formatDateTime } from "../lib/format";
import type { ImportStatus } from "../lib/types";
import QueryStatus from "./QueryStatus";

export const IMPORTS_KEY = [MINE, "imports"];

const laps = (count: number) => `${count} ${count === 1 ? "giro" : "giri"}`;

const REASON = { car: "auto non presente nel catalogo", track: "circuito non riconosciuto" };

function ImportBody({ status }: { status: ImportStatus }) {
  const queryClient = useQueryClient();
  const run = useMutation({
    mutationFn: api.runImport,
    onSuccess: (data) => queryClient.setQueryData(IMPORTS_KEY, data),
  });

  if (!status.enabled) {
    return (
      <p className="text-sm">
        Non trovo i risultati di LMU in <code className="break-all text-mist">{status.resultsDir}</code>. Se il gioco è
        installato altrove, indica la cartella con <code className="text-mist">LMU_DIR</code> nel file .env e riavvia il
        sito.
      </p>
    );
  }
  if (!status.driverName) {
    return <p className="text-sm">Imposta il nome pilota qui sopra: serve a riconoscere i tuoi giri nei risultati.</p>;
  }

  const { lastRun } = status;
  const mine = lastRun?.mine;
  const busy = run.isPending || status.running;
  return (
    <div className="grid gap-5">
      <div>
        <p className="display text-5xl tabular-nums">{status.savedLaps}</p>
        <p className="mt-1 text-sm text-mist">giri salvati nel tuo account</p>
      </div>
      <p className="text-sm text-mist">
        I giri nuovi arrivano da soli a fine sessione, mentre il sito è acceso. Si salvano solo quelli validi.
      </p>
      {lastRun && (
        <p className="text-sm">
          Ultimo controllo: {formatDateTime(lastRun.finishedAt)} · {lastRun.files} file letti
          {mine && mine.newLaps > 0 && ` · ${mine.newLaps} ${mine.newLaps === 1 ? "giro nuovo" : "giri nuovi"}`}
        </p>
      )}
      {mine && mine.unrecognized.length > 0 && (
        <div className="border-l-2 border-flame bg-night px-4 py-3 text-sm">
          <p className="font-semibold">Giri non importati</p>
          <ul className="mt-1.5 grid gap-1">
            {mine.unrecognized.map((item) => (
              <li key={`${item.kind}|${item.label}`}>
                {item.label} — {laps(item.laps)} <span className="text-mist">({REASON[item.kind]})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {lastRun && lastRun.unreadableFiles > 0 && (
        <p className="text-sm text-mist">
          {lastRun.unreadableFiles === 1 ? "1 file non leggibile" : `${lastRun.unreadableFiles} file non leggibili`}: si
          riprova al prossimo controllo.
        </p>
      )}
      {run.isError && (
        <p role="alert" className="border-l-2 border-signal bg-night px-4 py-3 text-sm">
          {run.error.message}
        </p>
      )}
      <button
        type="button"
        onClick={() => run.mutate()}
        disabled={busy}
        className="min-h-11 justify-self-start border border-line bg-night px-5 py-2 font-semibold transition-colors hover:border-white disabled:opacity-60"
      >
        {busy ? "Importo…" : "Importa ora"}
      </button>
    </div>
  );
}

export default function ImportPanel() {
  const status = useQuery({
    queryKey: IMPORTS_KEY,
    queryFn: api.imports,
    // Si torna qui dal gioco: è il momento in cui ci sono giri nuovi da mostrare
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (query.state.data?.running ? 1000 : false),
  });

  return (
    <section aria-labelledby="import-title" className="mt-10">
      <h2 id="import-title" className="text-lg font-semibold">
        Tempi da LMU
      </h2>
      <div className="mt-4 border border-line bg-night-2 p-6 sm:p-8">
        {status.data ? <ImportBody status={status.data} /> : <QueryStatus query={status} />}
      </div>
    </section>
  );
}
