import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useMe } from "../lib/auth";
import QueryStatus from "./QueryStatus";

// Pagine con dati dell'account: senza sessione si passa da Accedi e poi si torna qui
export default function RequireUser({ children }: { children: ReactNode }) {
  const me = useMe();
  const { pathname, search } = useLocation();
  if (me.isPending || me.isError) return <QueryStatus query={me} />;
  if (!me.data) return <Navigate to={`/accedi?da=${encodeURIComponent(pathname + search)}`} replace />;
  return children;
}
