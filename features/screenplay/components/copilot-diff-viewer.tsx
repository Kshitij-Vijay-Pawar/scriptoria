"use client";

import * as React from "react";
import {
  CalendarClock,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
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
import type { ScriptTree } from "@/lib/screenplay/script.service";
import {
  applyPatchToText,
  computeLineDiff,
  extractScenePlainText,
  type CopilotAction,
} from "@/lib/ai/copilot-actions";

interface CopilotDiffViewerProps {
  script: ScriptTree | null;
  actions: CopilotAction[];
  activeIndex: number;
  status: "pending" | "applying";
  errorText?: string | null;
  onSelectIndex: (index: number) => void;
  onApproveSingle: (index: number) => Promise<void>;
  onApproveAll: () => Promise<void>;
  onRejectSingle: (index: number) => void;
  onRejectAll: () => void;
  onCloseView: () => void;
}

function getActionHeader(action: CopilotAction): {
  badge: string;
  title: string;
  tone: "add" | "update" | "delete";
} {
  switch (action.type) {
    case "update_scene":
      return {
        badge: "UPDATED",
        title: action.sceneHeading || "Scene Edit",
        tone: "update",
      };
    case "create_scene":
      return {
        badge: "NEW SCENE",
        title: action.heading,
        tone: "add",
      };
    case "delete_scene":
      return {
        badge: "DELETE SCENE",
        title: action.sceneHeading || "Delete Scene",
        tone: "delete",
      };
    case "create_act":
      return {
        badge: "NEW ACT",
        title: action.title,
        tone: "add",
      };
    case "delete_act":
      return {
        badge: "DELETE ACT",
        title: action.actTitle || "Delete Act",
        tone: "delete",
      };
    case "create_sequence":
      return {
        badge: "NEW SEQUENCE",
        title: action.title,
        tone: "add",
      };
    case "delete_sequence":
      return {
        badge: "DELETE SEQUENCE",
        title: action.sequenceTitle || "Delete Sequence",
        tone: "delete",
      };
    case "create_character":
      return {
        badge: "NEW CHARACTER",
        title: action.name,
        tone: "add",
      };
    case "update_character":
      return {
        badge: "UPDATE CHARACTER",
        title: action.name || "Character Update",
        tone: "update",
      };
    case "delete_character":
      return {
        badge: "DELETE CHARACTER",
        title: action.name || "Delete Character",
        tone: "delete",
      };
    case "create_location":
      return {
        badge: "NEW LOCATION",
        title: action.name,
        tone: "add",
      };
    case "update_location":
      return {
        badge: "UPDATE LOCATION",
        title: action.name || "Location Update",
        tone: "update",
      };
    case "delete_location":
      return {
        badge: "DELETE LOCATION",
        title: action.name || "Delete Location",
        tone: "delete",
      };
    case "create_timeline_event":
      return {
        badge: "NEW TIMELINE EVENT",
        title: action.title,
        tone: "add",
      };
    case "update_timeline_event":
      return {
        badge: "UPDATE TIMELINE EVENT",
        title: action.title || "Timeline Event Update",
        tone: "update",
      };
    case "delete_timeline_event":
      return {
        badge: "DELETE TIMELINE EVENT",
        title: action.title || "Delete Timeline Event",
        tone: "delete",
      };
    case "create_board":
      return {
        badge: "NEW BOARD",
        title: action.title,
        tone: "add",
      };
    case "update_board":
      return {
        badge: "UPDATE / DRAW BOARD",
        title: action.newTitle || action.boardTitle || "Visual Board",
        tone: "update",
      };
    case "delete_board":
      return {
        badge: "DELETE BOARD",
        title: action.boardTitle || "Delete Visual Board",
        tone: "delete",
      };
  }
}

export function CopilotDiffViewer({
  script,
  actions,
  activeIndex,
  status,
  errorText,
  onSelectIndex,
  onApproveSingle,
  onApproveAll,
  onRejectSingle,
  onRejectAll,
  onCloseView,
}: CopilotDiffViewerProps) {
  const safeIndex = Math.min(Math.max(0, activeIndex), actions.length - 1);
  const action = actions[safeIndex];

  const allScenes = React.useMemo(
    () =>
      script
        ? script.acts.flatMap((a) => a.sequences.flatMap((sq) => sq.scenes))
        : [],
    [script],
  );

  if (!action) return null;

  const header = getActionHeader(action);
  const isApplying = status === "applying";

  const toneBarClass =
    header.tone === "delete"
      ? "border-red-500/30 bg-red-500/10"
      : header.tone === "add"
        ? "border-emerald-600/35 bg-emerald-500/12"
        : "border-emerald-500/25 bg-emerald-500/8";

  const toneBadgeClass =
    header.tone === "delete"
      ? "text-red-700 dark:text-red-300"
      : header.tone === "add"
        ? "text-emerald-800 dark:text-emerald-300"
        : "text-emerald-700 dark:text-emerald-400";

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-canvas">
      {/* Top Antigravity-style Review Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 ${toneBarClass}`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold tracking-wide ${toneBadgeClass}`}
          >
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
            ) : header.tone === "delete" ? (
              action.type === "delete_scene" ? (
                <Trash2 className="h-3.5 w-3.5" />
              ) : (
                <FolderMinus className="h-3.5 w-3.5" />
              )
            ) : header.tone === "add" ? (
              action.type === "create_scene" ? (
                <FilePlus2 className="h-3.5 w-3.5" />
              ) : (
                <FolderPlus className="h-3.5 w-3.5" />
              )
            ) : (
              <FileDiff className="h-3.5 w-3.5" />
            )}
            {header.badge}
          </span>
          <span className="truncate text-xs font-semibold text-ink-primary">
            {header.title}
          </span>
          {actions.length > 1 ? (
            <div className="flex shrink-0 items-center gap-1 rounded-md border border-border-subtle bg-surface px-1 py-0.5 text-[11px] text-ink-secondary">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => onSelectIndex(safeIndex - 1)}
                className="rounded p-0.5 hover:bg-elevated disabled:opacity-30"
                title="Previous change"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <span className="px-1 font-mono text-[10px]">
                {safeIndex + 1} / {actions.length}
              </span>
              <button
                type="button"
                disabled={safeIndex >= actions.length - 1}
                onClick={() => onSelectIndex(safeIndex + 1)}
                className="rounded p-0.5 hover:bg-elevated disabled:opacity-30"
                title="Next change"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isApplying ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Applying...
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRejectSingle(safeIndex)}
                className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:bg-red-500/10 hover:text-red-700"
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </button>
              <button
                type="button"
                onClick={() => void onApproveSingle(safeIndex)}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </button>
              {actions.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => void onApproveAll()}
                    className="inline-flex items-center gap-1 rounded-md bg-ink-primary px-2.5 py-1 text-xs font-medium text-surface transition-opacity hover:opacity-90"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Approve All ({actions.length})
                  </button>
                  <button
                    type="button"
                    onClick={onRejectAll}
                    className="rounded-md px-2 py-1 text-xs text-ink-muted hover:bg-surface hover:text-status-danger"
                  >
                    Reject All
                  </button>
                </>
              ) : null}
            </>
          )}
          <button
            type="button"
            onClick={onCloseView}
            title="Return to editor (keep changes pending)"
            className="ml-1 rounded-md p-1 text-ink-muted hover:bg-surface hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Summary & Error Strip */}
      {action.summary ? (
        <div className="border-b border-border-subtle bg-surface px-4 py-2 text-xs text-ink-secondary">
          <strong className="font-medium text-ink-primary">AI Summary:</strong>{" "}
          {action.summary}
        </div>
      ) : null}

      {errorText ? (
        <div className="border-b border-status-danger/30 bg-status-danger/10 px-4 py-2 text-xs text-status-danger">
          {errorText}
        </div>
      ) : null}

      {/* Center Diff Page Canvas */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-3xl overflow-hidden rounded-lg border border-border-subtle bg-surface shadow-xs">
          {action.type === "update_scene" ? (
            (() => {
              const existing = allScenes.find((s) => s.id === action.sceneId);
              const beforeText = existing
                ? extractScenePlainText(existing.screenplayBlocks)
                : action.findText ?? "";

              let afterText = beforeText;
              if (action.mode === "patch" && action.findText !== undefined) {
                const patched = applyPatchToText(
                  beforeText,
                  action.findText,
                  action.replaceText ?? "",
                );
                afterText = patched.matched
                  ? patched.updated
                  : action.newContent ?? action.replaceText ?? beforeText;
              } else if (action.newContent) {
                afterText = action.newContent;
              } else if (action.replaceText) {
                afterText = action.replaceText;
              }

              const diff = computeLineDiff(beforeText, afterText);
              const removedCount = diff.filter((d) => d.type === "removed").length;
              const addedCount = diff.filter((d) => d.type === "added").length;

              return (
                <>
                  <div className="flex items-center justify-between border-b border-border-subtle bg-elevated/60 px-4 py-2 text-[11px]">
                    <span className="font-medium text-ink-secondary">
                      Previous Version vs New Version
                    </span>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-red-700 dark:text-red-300">
                        -{removedCount} removed
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-300">
                        +{addedCount} added
                      </span>
                    </div>
                  </div>
                  <div className="divide-y divide-border-subtle/30 font-screenplay text-sm leading-relaxed">
                    {diff.map((line, idx) => (
                      <div
                        key={idx}
                        className={`flex items-start gap-3 px-4 py-1 ${
                          line.type === "removed"
                            ? "border-l-4 border-red-500 bg-red-500/12 text-red-800 dark:text-red-200"
                            : line.type === "added"
                              ? "border-l-4 border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200"
                              : "border-l-4 border-transparent text-ink-primary/85"
                        }`}
                      >
                        <span className="w-7 shrink-0 select-none text-right font-mono text-[11px] opacity-50">
                          {idx + 1}
                        </span>
                        <span className="w-3 shrink-0 select-none font-mono text-xs font-bold">
                          {line.type === "removed"
                            ? "-"
                            : line.type === "added"
                              ? "+"
                              : " "}
                        </span>
                        <span className="min-w-0 flex-1 whitespace-pre-wrap">
                          {line.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()
          ) : action.type === "create_scene" ? (
            (() => {
              const lines = [action.heading, ...action.content.split("\n")]
                .map((l) => l.trim())
                .filter(Boolean);
              return (
                <>
                  <div className="flex items-center justify-between border-b border-emerald-500/25 bg-emerald-500/10 px-4 py-2 text-[11px] text-emerald-800 dark:text-emerald-300">
                    <span className="font-semibold">
                      New Scene to be Added
                      {action.actTitle ? ` · ${action.actTitle}` : ""}
                      {action.sequenceTitle ? ` / ${action.sequenceTitle}` : ""}
                    </span>
                    <span className="font-mono">+{lines.length} lines</span>
                  </div>
                  <div className="divide-y divide-emerald-500/10 font-screenplay text-sm leading-relaxed">
                    {lines.map((line, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 border-l-4 border-emerald-500 bg-emerald-500/10 px-4 py-1 text-emerald-950 dark:text-emerald-200"
                      >
                        <span className="w-7 shrink-0 select-none text-right font-mono text-[11px] opacity-50">
                          {idx + 1}
                        </span>
                        <span className="w-3 shrink-0 select-none font-mono text-xs font-bold">
                          +
                        </span>
                        <span className="min-w-0 flex-1 whitespace-pre-wrap">
                          {line}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()
          ) : action.type === "delete_scene" ? (
            (() => {
              const existing = allScenes.find((s) => s.id === action.sceneId);
              const lines = existing
                ? extractScenePlainText(existing.screenplayBlocks)
                    .split("\n")
                    .filter(Boolean)
                : [action.sceneHeading || "Scene will be permanently deleted."];
              return (
                <>
                  <div className="flex items-center justify-between border-b border-red-500/30 bg-red-500/12 px-4 py-2 text-[11px] text-red-800 dark:text-red-300">
                    <span className="font-semibold">
                      Scene Marked for Deletion
                    </span>
                    <span className="font-mono">-{lines.length} lines</span>
                  </div>
                  <div className="divide-y divide-red-500/10 font-screenplay text-sm leading-relaxed">
                    {lines.map((line, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 border-l-4 border-red-500 bg-red-500/10 px-4 py-1 text-red-800 line-through dark:text-red-200"
                      >
                        <span className="w-7 shrink-0 select-none text-right font-mono text-[11px] opacity-50 no-underline">
                          {idx + 1}
                        </span>
                        <span className="w-3 shrink-0 select-none font-mono text-xs font-bold no-underline">
                          -
                        </span>
                        <span className="min-w-0 flex-1 whitespace-pre-wrap">
                          {line}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()
          ) : action.type === "create_character" ||
            action.type === "update_character" ||
            action.type === "delete_character" ? (
            <div
              className={`p-6 ${
                header.tone === "delete"
                  ? "border-l-4 border-red-500 bg-red-500/10 text-red-800 dark:text-red-200"
                  : "border-l-4 border-emerald-500 bg-emerald-500/10 text-ink-primary"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                {header.badge}
              </p>
              <h3 className="mt-1 font-serif text-xl">{header.title}</h3>
              <p className="mt-2 text-sm text-ink-secondary">{action.summary}</p>
              {action.type !== "delete_character" ? (
                <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                  {action.role ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Role</dt>
                      <dd className="mt-0.5 font-medium capitalize">{action.role}</dd>
                    </div>
                  ) : null}
                  {action.age ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Age</dt>
                      <dd className="mt-0.5 font-medium">{action.age}</dd>
                    </div>
                  ) : null}
                  {action.logline ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5 sm:col-span-2">
                      <dt className="text-[10px] uppercase text-ink-muted">Logline</dt>
                      <dd className="mt-0.5">{action.logline}</dd>
                    </div>
                  ) : null}
                  {action.arc ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5 sm:col-span-2">
                      <dt className="text-[10px] uppercase text-ink-muted">Character Arc</dt>
                      <dd className="mt-0.5">{action.arc}</dd>
                    </div>
                  ) : null}
                  {action.bio ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5 sm:col-span-2">
                      <dt className="text-[10px] uppercase text-ink-muted">Biography</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap">{action.bio}</dd>
                    </div>
                  ) : null}
                  {action.goals ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Goals</dt>
                      <dd className="mt-0.5">{action.goals}</dd>
                    </div>
                  ) : null}
                  {action.motivation ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Motivation</dt>
                      <dd className="mt-0.5">{action.motivation}</dd>
                    </div>
                  ) : null}
                  {action.voiceNotes ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5 sm:col-span-2">
                      <dt className="text-[10px] uppercase text-ink-muted">Voice Notes</dt>
                      <dd className="mt-0.5">{action.voiceNotes}</dd>
                    </div>
                  ) : null}
                  {action.fears ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Fears</dt>
                      <dd className="mt-0.5">{action.fears}</dd>
                    </div>
                  ) : null}
                  {action.secrets ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Secrets</dt>
                      <dd className="mt-0.5">{action.secrets}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </div>
          ) : action.type === "create_location" ||
            action.type === "update_location" ||
            action.type === "delete_location" ? (
            <div
              className={`p-6 ${
                header.tone === "delete"
                  ? "border-l-4 border-red-500 bg-red-500/10 text-red-800 dark:text-red-200"
                  : "border-l-4 border-emerald-500 bg-emerald-500/10 text-ink-primary"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                {header.badge}
              </p>
              <h3 className="mt-1 font-serif text-xl">{header.title}</h3>
              <p className="mt-2 text-sm text-ink-secondary">{action.summary}</p>
              {action.type !== "delete_location" ? (
                <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                  {action.interiorExterior ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">INT / EXT</dt>
                      <dd className="mt-0.5 font-medium">{action.interiorExterior}</dd>
                    </div>
                  ) : null}
                  {action.timeOfDayDefault ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Default Time</dt>
                      <dd className="mt-0.5 font-medium">{action.timeOfDayDefault}</dd>
                    </div>
                  ) : null}
                  {action.description ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5 sm:col-span-2">
                      <dt className="text-[10px] uppercase text-ink-muted">Description</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap">{action.description}</dd>
                    </div>
                  ) : null}
                  {action.atmosphereNotes ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5 sm:col-span-2">
                      <dt className="text-[10px] uppercase text-ink-muted">Atmosphere Notes</dt>
                      <dd className="mt-0.5">{action.atmosphereNotes}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </div>
          ) : action.type === "create_timeline_event" ||
            action.type === "update_timeline_event" ||
            action.type === "delete_timeline_event" ? (
            <div
              className={`p-6 ${
                header.tone === "delete"
                  ? "border-l-4 border-red-500 bg-red-500/10 text-red-800 dark:text-red-200"
                  : "border-l-4 border-emerald-500 bg-emerald-500/10 text-ink-primary"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                {header.badge}
              </p>
              <h3 className="mt-1 font-serif text-xl">{header.title}</h3>
              <p className="mt-2 text-sm text-ink-secondary">{action.summary}</p>
              {action.type !== "delete_timeline_event" ? (
                <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                  {action.storyDate ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Story Date / Time</dt>
                      <dd className="mt-0.5 font-medium">{action.storyDate}</dd>
                    </div>
                  ) : null}
                  {action.orderIndex !== undefined ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5">
                      <dt className="text-[10px] uppercase text-ink-muted">Order Position</dt>
                      <dd className="mt-0.5 font-medium">#{action.orderIndex + 1}</dd>
                    </div>
                  ) : null}
                  {action.description ? (
                    <div className="rounded-md border border-border-subtle bg-surface/80 p-2.5 sm:col-span-2">
                      <dt className="text-[10px] uppercase text-ink-muted">Event Details</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap">{action.description}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </div>
          ) : action.type === "create_board" ||
            action.type === "update_board" ||
            action.type === "delete_board" ? (
            <div
              className={`p-6 ${
                header.tone === "delete"
                  ? "border-l-4 border-red-500 bg-red-500/10 text-red-800 dark:text-red-200"
                  : "border-l-4 border-emerald-500 bg-emerald-500/10 text-ink-primary"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                {header.badge}
              </p>
              <h3 className="mt-1 font-serif text-xl">{header.title}</h3>
              <p className="mt-2 text-sm text-ink-secondary">{action.summary}</p>
              {action.type !== "delete_board" && action.drawing ? (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded bg-surface px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                      Mode: {action.drawing.mode ?? "append"}
                    </span>
                    <span className="rounded bg-surface px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                      {action.drawing.nodes.length} cards/shapes
                    </span>
                    {action.drawing.edges && action.drawing.edges.length > 0 ? (
                      <span className="rounded bg-surface px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                        {action.drawing.edges.length} connections
                      </span>
                    ) : null}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {action.drawing.nodes.slice(0, 12).map((n) => (
                      <div
                        key={n.id}
                        className="rounded-md border border-border-subtle bg-surface/85 p-2.5"
                      >
                        <div className="font-medium text-ink-primary">
                          {n.label}
                        </div>
                        {n.subtitle ? (
                          <div className="mt-0.5 text-[11px] text-ink-secondary">
                            {n.subtitle}
                          </div>
                        ) : null}
                        {n.group ? (
                          <div className="mt-1 text-[10px] uppercase tracking-wide text-ink-muted">
                            {n.group}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div
              className={`p-6 ${
                header.tone === "delete"
                  ? "border-l-4 border-red-500 bg-red-500/10 text-red-800 dark:text-red-200"
                  : "border-l-4 border-emerald-500 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider">
                {header.badge}
              </p>
              <h3 className="mt-1 font-serif text-xl">{header.title}</h3>
              <p className="mt-2 text-sm opacity-90">{action.summary}</p>
              {action.type === "create_act" && action.sequenceTitle ? (
                <p className="mt-2 text-xs opacity-75">
                  Initial Sequence: {action.sequenceTitle}
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
