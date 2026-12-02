import type { UseQueryResult } from "@tanstack/react-query";

export default function QueryStatus({ query }: { query: UseQueryResult<unknown> }) {
  if (query.isPending) return <p className="text-zinc-400">Caricamento…</p>;
  if (query.isError) return <p className="text-red-400">{query.error.message}</p>;
  return null;
}
