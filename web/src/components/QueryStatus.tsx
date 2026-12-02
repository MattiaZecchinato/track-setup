import type { UseQueryResult } from "@tanstack/react-query";

export default function QueryStatus({ query }: { query: UseQueryResult<unknown> }) {
  if (query.isPending) return <p className="text-mist">Caricamento…</p>;
  if (query.isError) {
    return (
      <p role="alert" className="border-l-2 border-signal bg-night-2 px-4 py-3">
        {query.error.message}
      </p>
    );
  }
  return null;
}
