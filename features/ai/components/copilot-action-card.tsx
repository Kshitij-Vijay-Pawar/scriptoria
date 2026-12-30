"use client";

import * as React from "react";
import {
  CalendarClock,
  Check,
  ExternalLink,
  FileDiff,
  FilePlus2,
  FolderMinus,
  FolderPlus,
  LayoutDashboard,
  Loader2,
  MapPin,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { CopilotAction } from "@/lib/ai/copilot-actions";

export type ActionCardStatus = "pending" | "applying" | "applied" | "rejected";

interface CopilotActionCardProps {
  actions: CopilotAction[];
  activeIndex: number | null;
  status: ActionCardStatus;
  errorText?: string | null;
  onInspectInEditor: (index: number) => void;
  onApproveAll: () => Promise<void>;
  onRejectAll: () => void;
}

function getActionMeta(action: CopilotAction): {
  tag: string;
  target: string;
  tone: "add" | "update" | "delete";
} {
  switch (action.type) {
    case "update_scene":
      return {
        tag: "MOD",
        target: action.sceneHeading || "Scene",
        tone: "update",
      };
    case "create_scene":
      return {
        tag: "NEW",
        target: action.heading,
        tone: "add",
      };
    case "delete_scene":
      return {
        tag: "DEL",
        target: action.sceneHeading || "Scene",
        tone: "delete",
      };
    case "create_act":
      return {
        tag: "NEW ACT",
        target: action.title,
        tone: "add",
      };
    case "delete_act":
      return {
        tag: "DEL ACT",
        target: action.actTitle || "Act",
        tone: "delete",
      };
    case "create_sequence":
      return {
        tag: "NEW SEQ",
        target: action.title,
        tone: "add",
      };
    case "delete_sequence":
      return {
        tag: "DEL SEQ",
        target: action.sequenceTitle || "Sequence",
        tone: "delete",
      };
    case "create_character":
      return {
        tag: "NEW CHAR",
        target: action.name,
        tone: "add",
      };
    case "update_character":
      return {
        tag: "MOD CHAR",
        target: action.name || "Character",
        tone: "update",
      };
    case "delete_character":
      return {
        tag: "DEL CHAR",
        target: action.name || "Character",
        tone: "delete",
      };
    case "create_location":
      return {
        tag: "NEW LOC",
        target: action.name,
        tone: "add",
      };
    case "update_location":
      return {
        tag: "MOD LOC",
        target: action.name || "Location",
        tone: "update",
      };
    case "delete_location":
      return {
        tag: "DEL LOC",
        target: action.name || "Location",
        tone: "delete",
      };
    case "create_timeline_event":
      return {
        tag: "NEW EVENT",
        target: action.title,
        tone: "add",
      };
    case "update_timeline_event":
      return {
        tag: "MOD EVENT",
        target: action.title || "Timeline Event",
        tone: "update",
      };
    case "delete_timeline_event":
      return {
        tag: "DEL EVENT",
        target: action.title || "Timeline Event",
        tone: "delete",
      };
    case "create_board":
      return {
        tag: "NEW BOARD",
        target: action.title,
        tone: "add",
      };
    case "update_board":
      return {
        tag: "DRAW BOARD",
        target: action.newTitle || action.boardTitle || "Visual Board",
        tone: "update",
      };
    case "delete_board":
      return {
        tag: "DEL BOARD",
        target: action.boardTitle || "Visual Board",
        tone: "delete",
      };
  }
}

export function CopilotActionCard({
  actions,
  activeIndex,
  status,
  errorText,
  onInspectInEditor,
  onApproveAll,
  onRejectAll,
}: CopilotActionCardProps) {
  return (
    <div className="mt-2.5 overflow-hidden rounded-xl border border-border-subtle bg-elevated/50">
      <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-primary">
          <FileDiff className="h-3.5 w-3.5 text-accent-primary" />
          <span>
            {actions.length} {actions.length === 1 ? "change" : "changes"} proposed
          </span>
        </div>
        <span className="text-[10px] text-ink-muted">
          {status === "applied"
            ? "Applied"
            : status === "rejected"
              ? "Rejected"
              : "Click to view diff"}
        </span>
      </div>

      <div className="divide-y divide-border-subtle/60">
        {actions.map((action, idx) => {
          const meta = getActionMeta(action);
          const isSelected = status === "pending" && activeIndex === idx;

          const rowTone =
            meta.tone === "delete"
              ? "border-l-2 border-red-500 bg-red-500/8 hover:bg-red-500/14"
              : meta.tone === "add"
                ? "border-l-2 border-emerald-600 bg-emerald-500/12 hover:bg-emerald-500/18"
                : "border-l-2 border-emerald-400 bg-emerald-500/6 hover:bg-emerald-500/12";

          const tagTone =
            meta.tone === "delete"
              ? "text-red-700 dark:text-red-400"
              : meta.tone === "add"
                ? "text-emerald-800 dark:text-emerald-300"
                : "text-emerald-700 dark:text-emerald-400";

          return (
            <button
              key={idx}
              type="button"
              disabled={status !== "pending"}
              onClick={() => onInspectInEditor(idx)}
              className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors disabled:cursor-default disabled:opacity-75 ${rowTone} ${
                isSelected ? "ring-1 ring-inset ring-accent-primary/50" : ""
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className={`shrink-0 ${tagTone}`}>
                  {action.type === "create_character" ||
                  action.type === "update_character" ||
                  action.type === "delete_character" ? (
                    <Users className="h-3.5 w-3.5" />
                  ) : action.type === "create_location" ||
                    action.type === "update_location" ||
                    action.type === "delete_location" ? (
                    <MapPin className="h-3.5 w-3.5" />
                  ) : action.type === "create_timeline_event" ||
                    action.type === "update_timeline_event" ||
                    action.type === "delete_timeline_event" ? (
                    <CalendarClock className="h-3.5 w-3.5" />
                  ) : action.type === "create_board" ||
                    action.type === "update_board" ||
                    action.type === "delete_board" ? (
                    <LayoutDashboard className="h-3.5 w-3.5" />
                  ) : meta.tone === "delete" ? (
                    action.type === "delete_scene" ? (
                      <Trash2 className="h-3.5 w-3.5" />
                    ) : (
                      <FolderMinus className="h-3.5 w-3.5" />
                    )
                  ) : meta.tone === "add" ? (
                    action.type === "create_scene" ? (
                      <FilePlus2 className="h-3.5 w-3.5" />
                    ) : (
                      <FolderPlus className="h-3.5 w-3.5" />
                    )
                  ) : (
                    <FileDiff className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={`truncate text-xs font-medium text-ink-primary ${
                      meta.tone === "delete" ? "line-through" : ""
                    }`}
                  >
                    {meta.target}
                  </div>
                  {action.summary ? (
                    <div className="truncate text-[10px] text-ink-muted">
                      {action.summary}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <span className={`font-mono text-[9px] font-bold ${tagTone}`}>
                  {meta.tag}
                </span>
                {status === "pending" ? (
                  <ExternalLink className="h-3 w-3 text-ink-muted" />
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {errorText ? (
        <div className="border-t border-status-danger/30 bg-status-danger/10 px-3 py-2 text-[11px] text-status-danger">
          {errorText}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 border-t border-border-subtle bg-surface/60 px-3 py-2">
        {status === "pending" ? (
          <>
            <button
              type="button"
              onClick={onRejectAll}
              className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:bg-elevated hover:text-ink-primary"
            >
              <X className="h-3 w-3" />
              Reject
            </button>
            <button
              type="button"
              onClick={() => void onApproveAll()}
              className="inline-flex items-center gap-1 rounded-md bg-ink-primary px-3 py-1 text-[11px] font-medium text-surface transition-opacity hover:opacity-90"
            >
              <Check className="h-3 w-3" />
              Approve All ({actions.length})
            </button>
          </>
        ) : status === "applying" ? (
          <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Applying approved changes...
          </div>
        ) : status === "applied" ? (
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <Check className="h-3.5 w-3.5" />
            Approved &amp; applied (saved in History)
          </div>
        ) : (
          <div className="text-[11px] text-ink-muted">
            Rejected — no changes applied.
          </div>
        )}
      </div>
    </div>
  );
}
