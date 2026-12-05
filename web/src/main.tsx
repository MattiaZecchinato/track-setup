import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/big-shoulders/opsz.css";
import "@fontsource-variable/archivo/wdth.css";
import App from "./App";
import { ApiError } from "./lib/api";
import "./styles.css";

// La sessione può finire mentre la pagina è aperta (chiusa da un altro dispositivo, cookie riusato, scadenza):
// il primo 401 la fa risultare uscita, così le pagine riservate rimandano ad Accedi
const onApiError = (error: Error) => {
  if (error instanceof ApiError && error.status === 401) queryClient.setQueryData(["me"], { user: null });
};

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onApiError }),
  mutationCache: new MutationCache({ onError: onApiError }),
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
