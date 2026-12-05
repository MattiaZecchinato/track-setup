import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { MINE } from "../lib/auth";
import { formatDateTime } from "../lib/format";
import type { AuthEventType } from "../lib/types";
import QueryStatus from "./QueryStatus";

const SESSIONS_KEY = [MINE, "sessions"];
const EVENTS_KEY = [MINE, "auth-events"];

const EVENT_LABEL: Record<AuthEventType, string> = {
  register: "Registrazione",
  login: "Accesso",
  login_failed: "Accesso fallito",
  logout: "Uscita",
  session_revoked: "Sessione chiusa a distanza",
  token_reuse: "Sessione chiusa: cookie riusato",
};
// Eventi che meritano attenzione: qualcuno ha provato la password o ha copiato il cookie
const WARNING_EVENTS = new Set<AuthEventType>(["login_failed", "token_reuse"]);

const origin = (host: string | null, ip: string | null) =>
  [host && `PC ${host}`, ip && `IP ${ip}`].filter(Boolean).join(" · ") || "Origine sconosciuta";

const secondaryButton =
  "min-h-11 border border-line bg-night px-4 font-semibold transition-colors hover:border-white disabled:opacity-60";

function SessionsSection() {
  const queryClient = useQueryClient();
  const sessions = useQuery({ queryKey: SESSIONS_KEY, queryFn: api.sessions });
  // Chiudere una sessione aggiunge anche una riga agli accessi
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
    void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
  };
  const close = useMutation({ mutationFn: api.closeSession, onSuccess: refresh });
  const closeOthers = useMutation({ mutationFn: api.closeOtherSessions, onSuccess: refresh });
  const error = close.error ?? closeOthers.error;
  const others = sessions.data?.filter((session) => !session.current).length ?? 0;

  return (
    <section aria-labelledby="sessions-title" className="mt-10">
      <h2 id="sessions-title" className="text-lg font-semibold">
        Sessioni attive
      </h2>
      <div className="mt-4 border border-line bg-night-2">
        {!sessions.data ? (
          <div className="p-6">
            <QueryStatus query={sessions} />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {sessions.data.map((session) => (
              <li key={session.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-x-3 font-semibold">
                    {session.device}
                    {session.current && <span className="text-sm font-semibold text-sky">Questa sessione</span>}
                  </p>
                  <p className="mt-1 text-sm text-mist">{origin(session.host, session.ip)}</p>
                  <p className="text-sm text-mist">
                    Entrata {formatDateTime(session.createdAt)} · ultima attività {formatDateTime(session.lastSeenAt)}
                    {session.persistent && " · ricordata"}
                  </p>
                </div>
                {!session.current && (
                  <button
                    type="button"
                    onClick={() => close.mutate(session.id)}
                    disabled={close.isPending}
                    aria-label={`Chiudi la sessione ${session.device}, entrata ${formatDateTime(session.createdAt)}`}
                    className={secondaryButton}
                  >
                    Chiudi
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {error && (
          <p role="alert" className="mx-6 mb-4 border-l-2 border-signal bg-night px-4 py-3 text-sm">
            {error.message}
          </p>
        )}
        {others > 0 && (
          <div className="border-t border-line px-6 py-4">
            <button
              type="button"
              onClick={() => closeOthers.mutate()}
              disabled={closeOthers.isPending}
              className={secondaryButton}
            >
              {closeOthers.isPending ? "Chiusura…" : `Chiudi tutte le altre (${others})`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function EventsSection() {
  const events = useInfiniteQuery({
    queryKey: EVENTS_KEY,
    queryFn: ({ pageParam }) => api.authEvents(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.hasMore ? last.events.at(-1)?.id : undefined),
  });

  return (
    <section aria-labelledby="events-title" className="mt-10">
      <h2 id="events-title" className="text-lg font-semibold">
        Accessi
      </h2>
      <div className="mt-4 border border-line bg-night-2">
        {!events.data ? (
          <div className="p-6">
            <QueryStatus query={events} />
          </div>
        ) : (
          // relative: tiene dentro lo scorrimento anche gli elementi posizionati
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-xl text-left text-sm">
              <thead className="text-mist">
                <tr className="border-b border-line">
                  <th scope="col" className="py-3 pr-4 pl-6 font-normal">Data</th>
                  <th scope="col" className="py-3 pr-4 font-normal">Evento</th>
                  <th scope="col" className="py-3 pr-4 font-normal">Dispositivo</th>
                  <th scope="col" className="py-3 pr-6 font-normal">Da dove</th>
                </tr>
              </thead>
              <tbody>
                {events.data.pages.flatMap((page) =>
                  page.events.map((event) => (
                    <tr key={event.id} className="border-b border-line/60 last:border-b-0">
                      <td className="py-2.5 pr-4 pl-6 whitespace-nowrap text-mist tabular-nums">
                        {formatDateTime(event.createdAt)}
                      </td>
                      <th
                        scope="row"
                        className={`py-2.5 pr-4 text-left font-semibold ${WARNING_EVENTS.has(event.type) ? "text-signal" : ""}`}
                      >
                        {EVENT_LABEL[event.type]}
                        {event.currentSession && <span className="ml-2 font-normal text-sky">questa sessione</span>}
                      </th>
                      <td className="py-2.5 pr-4 whitespace-nowrap">{event.device}</td>
                      <td className="py-2.5 pr-6 whitespace-nowrap text-mist">{origin(event.host, event.ip)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        )}
        {events.hasNextPage && (
          <div className="border-t border-line px-6 py-4">
            <button
              type="button"
              onClick={() => void events.fetchNextPage()}
              disabled={events.isFetchingNextPage}
              className={secondaryButton}
            >
              {events.isFetchingNextPage ? "Caricamento…" : "Mostra altri"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default function AccountSecurity() {
  return (
    <>
      <SessionsSection />
      <EventsSection />
    </>
  );
}
