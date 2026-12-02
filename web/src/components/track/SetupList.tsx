import { CONDITION_LABEL, SETUP_KIND_LABEL } from "../../lib/format";
import type { Setup } from "../../lib/types";

export default function SetupList({ setups }: { setups: Setup[] }) {
  if (setups.length === 0) {
    return <p className="text-zinc-400">Nessun setup per questa combinazione auto/circuito.</p>;
  }

  return (
    <ul className="grid gap-2">
      {setups.map((setup) => (
        <li key={setup.id}>
          <details className="rounded-lg border border-zinc-800 px-4 py-3">
            <summary className="cursor-pointer">
              <span className="font-medium">{setup.name}</span>
              <span className="ml-2 text-sm text-zinc-400">
                {SETUP_KIND_LABEL[setup.kind]} · {CONDITION_LABEL[setup.condition]}
                {setup.gameVersion && ` · v${setup.gameVersion}`}
              </span>
            </summary>
            {setup.notes && <p className="mt-3 text-sm text-zinc-300">{setup.notes}</p>}
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(setup.params).map(([section, values]) => (
                <div key={section}>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-400">{section}</h3>
                  <dl className="grid grid-cols-[1fr_auto] gap-x-3 text-sm">
                    {Object.entries(values).map(([key, value]) => (
                      <div key={key} className="contents">
                        <dt className="text-zinc-400">{key}</dt>
                        <dd className="tabular-nums">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
