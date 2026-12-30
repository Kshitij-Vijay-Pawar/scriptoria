"use client";

import Link from "next/link";
import { Eye, EyeOff, Keyboard, MapPin, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { Character, Location } from "@/lib/db/schema";
import type { EditorVisibilityOptions } from "@/lib/screenplay/types";
import { Badge } from "@/components/ui";
import { useEditorStore } from "@/stores/use-editor-store";

export interface SceneInspectorProps {
  projectId: string;
  sceneId: string | null;
}

const DISPLAY_TOGGLES: Array<{
  key: keyof EditorVisibilityOptions;
  label: string;
  hint: string;
}> = [
  { key: "showNotes", label: "Writer Notes", hint: "//" },
  { key: "showHeadings", label: "Headings", hint: "# ## ###" },
  { key: "showShots", label: "Shots", hint: "/shot" },
  { key: "showTransitions", label: "Transitions", hint: "/cut /fade" },
  { key: "showParentheticals", label: "Parentheticals", hint: "/paren" },
];

const SHORTCUT_GUIDE: Array<{ syntax: string; label: string }> = [
  { syntax: "# / ## / ###", label: "Heading 1–3" },
  { syntax: "//", label: "Writer Note" },
  { syntax: "@", label: "Character" },
  { syntax: "''", label: "Dialogue" },
  { syntax: "/cut, /fade", label: "Transitions & commands" },
];

export function SceneInspector({ projectId, sceneId }: SceneInspectorProps) {
  const visibility = useEditorStore((s) => s.visibility);
  const toggleVisibility = useEditorStore((s) => s.toggleVisibility);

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
    <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-l border-border-subtle bg-surface p-4 xl:flex">
      <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
        Editor View &amp; Links
      </p>

      <div className="mt-4 space-y-5">
        {/* Visibility Options */}
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
            <Eye className="h-3.5 w-3.5" />
            <span>Show in Editor</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {DISPLAY_TOGGLES.map((item) => {
              const checked = visibility[item.key];
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 rounded-sm px-1.5 py-1 text-xs text-ink-primary transition-colors hover:bg-elevated/70 cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleVisibility(item.key)}
                      className="h-3.5 w-3.5 accent-accent-ink cursor-pointer"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0 font-mono text-[10px] text-ink-muted">
                    {checked ? null : <EyeOff className="h-3 w-3" />}
                    {item.hint}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Linked Characters */}
        <div className="border-t border-border-subtle pt-4">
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

        {/* Linked Locations */}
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

        {/* Quick Syntax Reference */}
        <div className="border-t border-border-subtle pt-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
            <Keyboard className="h-3.5 w-3.5" />
            <span>Formatting Shortcuts</span>
          </div>
          <div className="mt-2 space-y-1">
            {SHORTCUT_GUIDE.map((item) => (
              <div
                key={item.syntax}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <code className="rounded-xs border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-primary">
                  {item.syntax}
                </code>
                <span className="truncate text-ink-muted">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
