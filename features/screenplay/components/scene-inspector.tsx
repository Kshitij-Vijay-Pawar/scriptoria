"use client";

import Link from "next/link";
import { MapPin, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { Character, Location } from "@/lib/db/schema";
import { Badge } from "@/components/ui";

export interface SceneInspectorProps {
  projectId: string;
  sceneId: string | null;
}

export function SceneInspector({ projectId, sceneId }: SceneInspectorProps) {
  const { data } = useQuery({
    queryKey: ["scene-links", sceneId],
    enabled: Boolean(sceneId),
    queryFn: async () => {
      const res = await fetch(`/api/scenes/${sceneId}/links`);
      if (!res.ok) throw new Error("Failed to load scene links");
      return (await res.json()) as {
        characters: Character[];
        locations: Location[];
      };
    },
  });

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-l border-border-subtle bg-surface p-4 xl:flex">
      <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
        Scene Inspector
      </p>

      <div className="mt-4 space-y-5">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
            <Users className="h-3.5 w-3.5" />
            <span>Characters</span>
          </div>
          {!data || data.characters.length === 0 ? (
            <p className="mt-1.5 text-xs text-ink-muted">
              No linked characters yet.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.characters.map((c) => (
                <Link key={c.id} href={`/studio/${projectId}/characters`}>
                  <Badge variant="ink">{c.name}</Badge>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
            <MapPin className="h-3.5 w-3.5" />
            <span>Locations</span>
          </div>
          {!data || data.locations.length === 0 ? (
            <p className="mt-1.5 text-xs text-ink-muted">
              No linked locations yet.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.locations.map((loc) => (
                <Link key={loc.id} href={`/studio/${projectId}/locations`}>
                  <Badge>{loc.name}</Badge>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
