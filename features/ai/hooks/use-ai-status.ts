"use client";

import { useQuery } from "@tanstack/react-query";

export interface AiStatusResponse {
  configured: boolean;
  providers: string[];
  source: "byok" | "env" | "none";
}

export function useAiStatus() {
  const query = useQuery({
    queryKey: ["ai-status"],
    staleTime: 30_000,
    queryFn: async (): Promise<AiStatusResponse> => {
      const res = await fetch("/api/settings/ai-status");
      if (!res.ok) {
        return { configured: false, providers: [], source: "none" };
      }
      return (await res.json()) as AiStatusResponse;
    },
  });

  return {
    aiConfigured: Boolean(query.data?.configured),
    isLoading: query.isLoading,
    providers: query.data?.providers ?? [],
    source: query.data?.source ?? "none",
  };
}
