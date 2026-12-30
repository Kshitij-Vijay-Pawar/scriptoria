"use client";

import * as React from "react";
import { ChevronRight, Film, Star, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WorkspaceTab } from "@/stores/use-workspace-store";

export interface WorkspaceTabsBarProps {
  tabs: WorkspaceTab[];
  activeTabId: string | null;
  favorites: string[];
  breadcrumb: {
    scriptTitle: string;
    actTitle?: string;
    sequenceTitle?: string;
    sceneHeading?: string;
  };
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onToggleFavorite: (id: string) => void;
}

export function WorkspaceTabsBar({
  tabs,
  activeTabId,
  favorites,
  breadcrumb,
  onSelectTab,
  onCloseTab,
  onToggleFavorite,
}: WorkspaceTabsBarProps) {
  return (
    <div className="border-b border-border-subtle bg-surface/70">
      {tabs.length > 0 ? (
        <div className="flex items-center justify-between border-b border-border-subtle/70 px-2">
          <div className="flex items-center gap-0.5 overflow-x-auto py-1">
            {tabs.map((tab) => {
              const isActive = tab.id === activeTabId;
              const isPinned = favorites.includes(tab.id);
              return (
                <div
                  key={tab.id}
                  className={cn(
                    "group flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs transition-colors",
                    isActive
                      ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                      : "text-ink-secondary hover:bg-elevated/60",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className="flex items-center gap-1.5 max-w-[180px] cursor-pointer"
                  >
                    <Film className="h-3 w-3 shrink-0 text-ink-muted" />
                    <span className="truncate">{tab.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(tab.id)}
                    aria-label={isPinned ? "Unpin favorite" : "Pin favorite"}
                    className={cn(
                      "rounded-xs p-0.5 cursor-pointer",
                      isPinned
                        ? "text-accent-seal"
                        : "opacity-0 group-hover:opacity-100 text-ink-muted hover:text-ink-primary",
                    )}
                  >
                    <Star
                      className={cn("h-3 w-3", isPinned && "fill-current")}
                    />
                  </button>
                  {tabs.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => onCloseTab(tab.id)}
                      aria-label={`Close ${tab.title}`}
                      className="rounded-xs p-0.5 text-ink-muted hover:bg-surface hover:text-ink-primary cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

    </div>
  );
}
