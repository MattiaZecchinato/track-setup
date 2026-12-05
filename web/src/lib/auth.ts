import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { User } from "./types";

// Chiave di partenza per le query con dati dell'account: al cambio di utente vanno buttate
export const MINE = "mine";

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: api.me, staleTime: Infinity, select: (data) => data.user });
}

export function useSetUser() {
  const queryClient = useQueryClient();
  return (user: User | null) => {
    queryClient.setQueryData(["me"], { user });
    void queryClient.resetQueries({ queryKey: [MINE] });
  };
}
