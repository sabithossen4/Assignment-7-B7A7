"use client";
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useState, createContext } from "react";
import { toast, Toaster } from "sonner";
export const Navigation = createContext({
  open: false,
  toggle: (_v: boolean) => {},
});
export function Providers({ children }: { children: React.ReactNode }) {
  const [open, toggle] = useState(false);
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: (e) => toast.error(e.message) }),
        defaultOptions: {
          queries: {
            staleTime: 20000,
            retry: false,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  return (
    <Navigation.Provider value={{ open, toggle }}>
      <QueryClientProvider client={client}>
        {children}
        <Toaster richColors position="top-center" />
      </QueryClientProvider>
    </Navigation.Provider>
  );
}
