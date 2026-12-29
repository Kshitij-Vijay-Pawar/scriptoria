"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider, ToastViewport } from "@/components/ui/toast";
import { useEditorStore } from "@/stores/use-editor-store";

function ThemeSync() {
  const theme = useEditorStore((state) => state.theme);

  React.useEffect(() => {
    const root = document.documentElement;
    if (theme === "darkroom") {
      root.setAttribute("data-theme", "darkroom");
    } else {
      root.removeAttribute("data-theme");
    }
  }, [theme]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <ToastProvider swipeDirection="right">
        {children}
        <ToastViewport />
      </ToastProvider>
    </QueryClientProvider>
  );
}
