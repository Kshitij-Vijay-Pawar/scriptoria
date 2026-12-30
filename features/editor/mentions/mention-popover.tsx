"use client";

import * as React from "react";
import {
  AlertTriangle,
  Camera,
  Clock,
  Film,
  MapPin,
  Package,
  Plus,
  Sparkles,
  StickyNote,
  User,
} from "lucide-react";
import type { MentionCandidate } from "@/lib/mentions/mentions.service";
import type { ScreenplayElementType } from "@/lib/screenplay/types";
import { cn } from "@/lib/utils";
import {
  findNearDuplicates,
  type DetectedTrigger,
} from "./scene-heading-parser";

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  element?: ScreenplayElementType;
  insertText?: string;
  action?: "open-ai";
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  { id: "cut", label: "/cut", description: "Transition — CUT TO:", element: "transition", insertText: "CUT TO:" },
  { id: "fade", label: "/fade", description: "Transition — FADE OUT.", element: "transition", insertText: "FADE OUT." },
  { id: "fadein", label: "/fadein", description: "Transition — FADE IN:", element: "transition", insertText: "FADE IN:" },
  { id: "dissolve", label: "/dissolve", description: "Transition — DISSOLVE TO:", element: "transition", insertText: "DISSOLVE TO:" },
  { id: "smash", label: "/smash", description: "Transition — SMASH CUT TO:", element: "transition", insertText: "SMASH CUT TO:" },
  { id: "scene", label: "/scene", description: "Scene Heading (INT./EXT.)", element: "sceneHeading" },
  { id: "action", label: "/action", description: "Action block", element: "action" },
  { id: "character", label: "/character", description: "Character cue (@ )", element: "character" },
  { id: "dialogue", label: "/dialogue", description: "Dialogue block ('' )", element: "dialogue" },
  { id: "paren", label: "/paren", description: "Parenthetical (beat)", element: "parenthetical", insertText: "()" },
  { id: "transition", label: "/transition", description: "Custom Transition", element: "transition" },
  { id: "shot", label: "/shot", description: "Camera shot direction", element: "shot" },
  { id: "note", label: "/note", description: "Writer note (// )", element: "note" },
  { id: "h1", label: "/h1", description: "Heading 1 (# )", element: "heading1" },
  { id: "h2", label: "/h2", description: "Heading 2 (## )", element: "heading2" },
  { id: "h3", label: "/h3", description: "Heading 3 (### )", element: "heading3" },
  { id: "ai", label: "/ai", description: "Open AI Copilot panel", action: "open-ai" },
];

export function filterSlashCommands(query: string): SlashCommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter(
    (cmd) =>
      cmd.id.includes(q) ||
      cmd.label.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q),
  );
}

export interface MentionPopoverProps {
  trigger: DetectedTrigger;
  candidates: MentionCandidate[];
  isLoading: boolean;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onSelectCandidate: (candidate: MentionCandidate) => void;
  onSelectCommand: (command: SlashCommandItem) => void;
  onCreateInline?: (
    entityType: "character" | "location" | "prop",
    name: string,
  ) => Promise<void>;
  onDismiss: () => void;
}

export function MentionPopover({
  trigger,
  candidates,
  isLoading,
  selectedIndex,
  onSelectIndex,
  onSelectCandidate,
  onSelectCommand,
  onCreateInline,
  onDismiss,
}: MentionPopoverProps) {
  const [creating, setCreating] = React.useState(false);

  const isCommand = trigger.entityType === "command";
  const filteredCommands = React.useMemo(() => {
    if (!isCommand) return [];
    return filterSlashCommands(trigger.query);
  }, [isCommand, trigger.query]);

  const canCreateInline =
    !isCommand &&
    (trigger.entityType === "character" ||
      trigger.entityType === "location" ||
      trigger.entityType === "prop") &&
    trigger.query.trim().length >= 2 &&
    Boolean(onCreateInline);

  const nearDuplicates = React.useMemo(() => {
    if (!canCreateInline) return [];
    const existingNames = candidates.flatMap((c) => [c.label, ...c.aliases]);
    return findNearDuplicates(trigger.query.trim(), existingNames);
  }, [canCreateInline, candidates, trigger.query]);

  const headerLabel = isCommand
    ? "Editor Commands (/)"
    : trigger.entityType === "character"
      ? "Characters (@)"
      : trigger.entityType === "location"
        ? "Locations (#)"
        : trigger.entityType === "prop"
          ? "Props (!)"
          : trigger.entityType === "event"
            ? "Story Events (^)"
            : "Scenes ([[)";

  return (
    <div
      role="listbox"
      aria-label={headerLabel}
      className="z-40 w-80 overflow-hidden rounded-lg border border-border-strong bg-elevated shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-border-subtle bg-surface px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
        <span>{headerLabel}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="text-[10px] text-ink-muted hover:text-ink-primary cursor-pointer"
        >
          Esc
        </button>
      </div>

      <div className="max-h-64 overflow-y-auto p-1">
        {isCommand ? (
          filteredCommands.length === 0 ? (
            <p className="px-3 py-2 text-xs text-ink-muted">
              No matching commands
            </p>
          ) : (
            filteredCommands.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                onMouseEnter={() => onSelectIndex(idx)}
                onClick={() => onSelectCommand(cmd)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                  idx === selectedIndex
                    ? "bg-surface text-ink-primary"
                    : "text-ink-secondary hover:bg-surface/60",
                )}
              >
                {cmd.id === "shot" ? (
                  <Camera className="h-3.5 w-3.5 text-accent-ink" />
                ) : cmd.id === "note" ? (
                  <StickyNote className="h-3.5 w-3.5 text-accent-seal" />
                ) : cmd.id === "ai" ? (
                  <Sparkles className="h-3.5 w-3.5 text-accent-ink" />
                ) : (
                  <Film className="h-3.5 w-3.5 text-ink-muted" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-mono font-medium text-ink-primary">
                    {cmd.label}
                  </div>
                  <div className="truncate text-[11px] text-ink-muted">
                    {cmd.description}
                  </div>
                </div>
                {idx === selectedIndex ? (
                  <span className="shrink-0 rounded-xs border border-border-subtle bg-elevated px-1 py-0.5 font-mono text-[10px] text-ink-muted">
                    ↵
                  </span>
                ) : null}
              </button>
            ))
          )
        ) : isLoading ? (
          <p className="px-3 py-2 text-xs text-ink-muted">Searching...</p>
        ) : candidates.length === 0 ? (
          <p className="px-3 py-2 text-xs text-ink-muted">
            No matching {trigger.entityType}s found.
          </p>
        ) : (
          candidates.map((item, idx) => (
            <button
              key={`${item.entityType}-${item.entityId}`}
              type="button"
              onMouseEnter={() => onSelectIndex(idx)}
              onClick={() => onSelectCandidate(item)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                idx === selectedIndex
                  ? "bg-surface text-ink-primary"
                  : "text-ink-secondary hover:bg-surface/60",
              )}
            >
              {item.avatarUrl ? (
                <img
                  src={item.avatarUrl}
                  alt={item.label}
                  className="h-6 w-6 shrink-0 rounded-full object-cover border border-border-subtle"
                />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface border border-border-subtle text-ink-muted">
                  {item.entityType === "character" ? (
                    <User className="h-3 w-3" />
                  ) : item.entityType === "location" ? (
                    <MapPin className="h-3 w-3" />
                  ) : item.entityType === "prop" ? (
                    <Package className="h-3 w-3" />
                  ) : item.entityType === "event" ? (
                    <Clock className="h-3 w-3" />
                  ) : (
                    <Film className="h-3 w-3" />
                  )}
                </span>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-medium text-ink-primary">
                    {item.label}
                  </span>
                  {item.badge ? (
                    <span className="rounded-xs bg-canvas px-1 py-0.5 text-[10px] uppercase text-ink-muted border border-border-subtle">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                {item.subtitle ? (
                  <p className="truncate text-[11px] text-ink-muted">
                    {item.subtitle}
                  </p>
                ) : null}
              </div>

              {item.appearanceCount > 0 ? (
                <span className="text-[10px] text-ink-muted">
                  {item.appearanceCount}×
                </span>
              ) : null}
            </button>
          ))
        )}
      </div>

      {canCreateInline ? (
        <div className="border-t border-border-subtle bg-surface/60 p-2">
          {nearDuplicates.length > 0 ? (
            <div className="mb-1.5 flex items-start gap-1.5 rounded-sm bg-canvas px-2 py-1 text-[11px] text-status-warning border border-border-subtle">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              <span>
                Similar existing: {nearDuplicates.slice(0, 2).join(", ")}
              </span>
            </div>
          ) : null}
          <button
            type="button"
            disabled={creating}
            onClick={async () => {
              if (!onCreateInline) return;
              setCreating(true);
              try {
                await onCreateInline(
                  trigger.entityType as "character" | "location" | "prop",
                  trigger.query.trim(),
                );
              } finally {
                setCreating(false);
              }
            }}
            className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-accent-ink hover:bg-elevated cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {creating
                ? "Creating..."
                : `Create ${trigger.entityType} "${trigger.query.trim()}"`}
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
