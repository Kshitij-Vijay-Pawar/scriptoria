"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Brain,
  Clock,
  Film,
  Lightbulb,
  MapPin,
  Maximize2,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import type { Scene } from "@/lib/db/schema";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  scenes: Scene[];
  onSelectScene: (scene: Scene) => void;
  onOpenGlobalSearch: () => void;
  onOpenIdeaInbox: () => void;
  onToggleZenMode: () => void;
  onToggleCopilot: () => void;
  aiConfigured?: boolean;
}

interface PaletteEntry {
  id: string;
  group: "Actions" | "Scenes" | "Modules";
  label: string;
  hint?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  projectId,
  scenes,
  onSelectScene,
  onOpenGlobalSearch,
  onOpenIdeaInbox,
  onToggleZenMode,
  onToggleCopilot,
  aiConfigured = false,
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [prevOpen, setPrevOpen] = React.useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setQuery("");
      setSelectedIndex(0);
    }
  }

  const entries = React.useMemo<PaletteEntry[]>(() => {
    const actions: PaletteEntry[] = [
      {
        id: "action-search",
        group: "Actions",
        label: "Global Project Search",
        hint: "Ctrl+Shift+K",
        icon: <Search className="h-3.5 w-3.5" />,
        onSelect: () => {
          onOpenChange(false);
          onOpenGlobalSearch();
        },
      },
      {
        id: "action-ideas",
        group: "Actions",
        label: "Open Quick Notes & Idea Inbox",
        hint: "Ctrl+Shift+I",
        icon: <Lightbulb className="h-3.5 w-3.5" />,
        onSelect: () => {
          onOpenChange(false);
          onOpenIdeaInbox();
        },
      },
      {
        id: "action-zen",
        group: "Actions",
        label: "Toggle Zen Mode",
        hint: "Distraction-free",
        icon: <Maximize2 className="h-3.5 w-3.5" />,
        onSelect: () => {
          onOpenChange(false);
          onToggleZenMode();
        },
      },
      ...(aiConfigured
        ? [
            {
              id: "action-copilot",
              group: "Actions" as const,
              label: "Toggle AI Copilot",
              hint: "AI",
              icon: <Sparkles className="h-3.5 w-3.5" />,
              onSelect: () => {
                onOpenChange(false);
                onToggleCopilot();
              },
            },
          ]
        : []),
    ];

    const sceneEntries: PaletteEntry[] = scenes.map((sc) => ({
      id: `scene-${sc.id}`,
      group: "Scenes",
      label: sc.heading,
      hint: sc.sceneNumber ? `Scene ${sc.sceneNumber}` : undefined,
      icon: <Film className="h-3.5 w-3.5" />,
      onSelect: () => {
        onSelectScene(sc);
        onOpenChange(false);
      },
    }));

    const modules: PaletteEntry[] = [
      {
        id: "mod-characters",
        group: "Modules",
        label: "Character Bible & Cast Board",
        icon: <Users className="h-3.5 w-3.5" />,
        onSelect: () => {
          onOpenChange(false);
          router.push(`/studio/${projectId}/characters`);
        },
      },
      {
        id: "mod-locations",
        group: "Modules",
        label: "Locations & Props",
        icon: <MapPin className="h-3.5 w-3.5" />,
        onSelect: () => {
          onOpenChange(false);
          router.push(`/studio/${projectId}/locations`);
        },
      },
      {
        id: "mod-timeline",
        group: "Modules",
        label: "Story Timeline & Beats",
        icon: <Clock className="h-3.5 w-3.5" />,
        onSelect: () => {
          onOpenChange(false);
          router.push(`/studio/${projectId}/timeline`);
        },
      },
      ...(aiConfigured
        ? [
            {
              id: "mod-memory",
              group: "Modules" as const,
              label: "AI Memory & Continuity",
              icon: <Brain className="h-3.5 w-3.5" />,
              onSelect: () => {
                onOpenChange(false);
                router.push(`/studio/${projectId}/memory`);
              },
            },
          ]
        : []),
    ];

    return [...actions, ...sceneEntries, ...modules];
  }, [
    scenes,
    projectId,
    router,
    onOpenChange,
    onOpenGlobalSearch,
    onOpenIdeaInbox,
    onToggleZenMode,
    onToggleCopilot,
    aiConfigured,
    onSelectScene,
  ]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.label.toLowerCase().includes(q) ||
        e.group.toLowerCase().includes(q) ||
        (e.hint?.toLowerCase().includes(q) ?? false),
    );
  }, [entries, query]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length === 0 ? 0 : (prev + 1) % filtered.length,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length === 0
          ? 0
          : (prev - 1 + filtered.length) % filtered.length,
      );
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex]!.onSelect();
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden">
        <DialogTitle className="sr-only">Command Palette</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-3">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Jump to scene, module, or action..."
            className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
          <kbd className="rounded-xs border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-ink-muted">
              No matching commands or scenes.
            </p>
          ) : (
            filtered.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={entry.onSelect}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                  idx === selectedIndex
                    ? "bg-surface text-ink-primary"
                    : "text-ink-secondary hover:bg-surface/60",
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="text-ink-muted">{entry.icon}</span>
                  <span className="truncate font-medium">{entry.label}</span>
                </span>
                <span className="ml-3 shrink-0 text-[10px] uppercase tracking-wider text-ink-muted">
                  {entry.hint ?? entry.group}
                </span>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
