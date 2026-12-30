"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Clock,
  Film,
  Lightbulb,
  MapPin,
  Package,
  Search,
  User,
} from "lucide-react";
import type { GlobalSearchResultItem } from "@/lib/mentions/mentions.service";
import { Badge, Dialog, DialogContent, DialogTitle } from "@/components/ui";

export interface GlobalSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onSelectScene?: (sceneId: string) => void;
}

export function GlobalSearchModal({
  open,
  onOpenChange,
  projectId,
  onSelectScene,
}: GlobalSearchModalProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  const { data: results = [], isFetching } = useQuery({
    queryKey: ["global-search", projectId, query],
    enabled: open && query.trim().length >= 2,
    queryFn: async (): Promise<GlobalSearchResultItem[]> => {
      const res = await fetch(
        `/api/projects/${projectId}/search?q=${encodeURIComponent(query.trim())}`,
      );
      if (!res.ok) return [];
      const body = (await res.json()) as { results: GlobalSearchResultItem[] };
      return body.results;
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden">
        <DialogTitle className="sr-only">Global Project Search</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-3">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across scenes, dialogue, characters, locations, props, and notes..."
            className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {query.trim().length < 2 ? (
            <p className="px-3 py-8 text-center text-xs text-ink-muted">
              Type at least 2 characters to search your entire project.
            </p>
          ) : isFetching ? (
            <p className="px-3 py-8 text-center text-xs text-ink-muted">
              Searching...
            </p>
          ) : results.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-ink-muted">
              No results found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <div className="space-y-1">
              {results.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    if (item.kind === "scene" && item.sceneId && onSelectScene) {
                      onSelectScene(item.sceneId);
                    } else {
                      router.push(item.href);
                    }
                  }}
                  className="flex w-full items-start gap-3 rounded-md px-3 py-2 text-left hover:bg-surface cursor-pointer"
                >
                  <span className="mt-0.5 text-ink-muted">
                    {item.kind === "scene" ? (
                      <Film className="h-4 w-4" />
                    ) : item.kind === "character" ? (
                      <User className="h-4 w-4" />
                    ) : item.kind === "location" ? (
                      <MapPin className="h-4 w-4" />
                    ) : item.kind === "prop" ? (
                      <Package className="h-4 w-4" />
                    ) : item.kind === "event" ? (
                      <Clock className="h-4 w-4" />
                    ) : (
                      <Lightbulb className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-medium text-ink-primary">
                        {item.title}
                      </span>
                      <Badge>{item.kind}</Badge>
                    </div>
                    {item.snippet ? (
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-ink-muted">
                        {item.snippet}
                      </p>
                    ) : null}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
