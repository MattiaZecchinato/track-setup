import type { ReactNode } from "react";
import { CONDITION_LABEL, SETUP_KIND_LABEL } from "../../lib/format";
import type { Setup } from "../../lib/types";

function Tag({ children }: { children: ReactNode }) {
  return <span className="border border-line px-2 py-0.5 text-sm text-mist">{children}</span>;
}

export default function SetupList({ setups }: { setups: Setup[] }) {
  if (setups.length === 0) {
    return <p className="max-w-prose text-mist">Nessun setup salvato per quest'auto su questo tracciato.</p>;
  }

  return (
    <ul className="border-t border-line">
      {setups.map((setup) => (
        <li key={setup.id} className="border-b border-line">
          <details className="group">
            <summary className="flex flex-wrap items-center gap-3 py-4 marker:text-signal">
              <span className="display text-2xl group-open:text-signal">{setup.name}</span>
              <Tag>{SETUP_KIND_LABEL[setup.kind]}</Tag>
              <Tag>{CONDITION_LABEL[setup.condition]}</Tag>
              {setup.gameVersion && <Tag>Versione {setup.gameVersion}</Tag>}
            </summary>
            <div className="pb-6">
              {setup.notes && <p className="mb-5 max-w-prose">{setup.notes}</p>}
              <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(setup.params).map(([section, values]) => (
                  <div key={section}>
                    <h3 className="mb-2 font-semibold">{section}</h3>
                    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                      {Object.entries(values).map(([key, value]) => (
                        <div key={key} className="contents">
                          <dt className="text-mist">{key}</dt>
                          <dd className="tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
