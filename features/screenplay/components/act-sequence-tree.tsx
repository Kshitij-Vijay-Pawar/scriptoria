"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FileText,
  Folder,
  FolderOpen,
  GripVertical,
  Layers,
  Plus,
  Search,
  X,
} from "lucide-react";
import type { Scene } from "@/lib/db/schema";
import type { ScriptTree } from "@/lib/screenplay/script.service";
import { cn } from "@/lib/utils";
import { useCopilotStore } from "@/stores/copilot-store";

const MIN_WIDTH = 200;
const MAX_WIDTH = 520;
const DEFAULT_WIDTH = 288;
const WIDTH_STEP = 32;
const WIDTH_STORAGE_KEY = "scriptoria-structure-width";

export interface ActSequenceTreeProps {
  script: ScriptTree;
  activeSceneId: string | null;
  onSelectScene: (scene: Scene) => void;
  onAddAct: () => void | Promise<void>;
  onAddSequence: (actId: string) => void | Promise<void>;
  onAddScene: (actId: string, sequenceId: string) => void | Promise<void>;
  onReorderScenes: (orderedSceneIds: string[]) => void;
}

function clampWidth(value: number): number {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, value));
}

export function ActSequenceTree({
  script,
  activeSceneId,
  onSelectScene,
  onAddAct,
  onAddSequence,
  onAddScene,
  onReorderScenes,
}: ActSequenceTreeProps) {
  const [draggedId, setDraggedId] = React.useState<string | null>(null);
  const [dragOverId, setDragOverId] = React.useState<string | null>(null);
  const [collapsedActs, setCollapsedActs] = React.useState<Record<string, boolean>>({});
  const [collapsedSeqs, setCollapsedSeqs] = React.useState<Record<string, boolean>>({});
  const [filter, setFilter] = React.useState("");
  const [width, setWidth] = React.useState<number>(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = React.useState(false);

  const pendingProposal = useCopilotStore((s) => s.pendingProposal);
  const setActiveReviewIndex = useCopilotStore((s) => s.setActiveReviewIndex);

  const pendingMeta = React.useMemo(() => {
    const actions = pendingProposal?.actions ?? [];
    const updatedSceneIdx = new Map<string, number>();
    const deletedSceneIdx = new Map<string, number>();
    const deletedActIdx = new Map<string, number>();
    const deletedSeqIdx = new Map<string, number>();
    const newScenesBySeq = new Map<string, Array<{ heading: string; index: number }>>();
    const newActs: Array<{ title: string; sequenceTitle?: string; index: number; scenes: Array<{ heading: string; index: number }> }> = [];
    const unmatchedNewScenes: Array<{ heading: string; index: number }> = [];

    actions.forEach((a, index) => {
      if (a.type === "update_scene") updatedSceneIdx.set(a.sceneId, index);
      else if (a.type === "delete_scene") deletedSceneIdx.set(a.sceneId, index);
      else if (a.type === "delete_act") deletedActIdx.set(a.actId, index);
      else if (a.type === "delete_sequence") deletedSeqIdx.set(a.sequenceId, index);
      else if (a.type === "create_act") {
        newActs.push({ title: a.title, sequenceTitle: a.sequenceTitle, index, scenes: [] });
      }
    });

    actions.forEach((a, index) => {
      if (a.type !== "create_scene") return;
      if (a.sequenceId) {
        const list = newScenesBySeq.get(a.sequenceId) ?? [];
        list.push({ heading: a.heading, index });
        newScenesBySeq.set(a.sequenceId, list);
        return;
      }
      if (a.actTitle) {
        const matchedNewAct = newActs.find(
          (na) => na.title.toLowerCase() === a.actTitle!.trim().toLowerCase(),
        );
        if (matchedNewAct) {
          matchedNewAct.scenes.push({ heading: a.heading, index });
          return;
        }
      }
      // Attach to last sequence of target actId if present
      if (a.actId) {
        const actObj = script.acts.find((act) => act.id === a.actId);
        const lastSeq = actObj?.sequences[actObj.sequences.length - 1];
        if (lastSeq) {
          const list = newScenesBySeq.get(lastSeq.id) ?? [];
          list.push({ heading: a.heading, index });
          newScenesBySeq.set(lastSeq.id, list);
          return;
        }
      }
      unmatchedNewScenes.push({ heading: a.heading, index });
    });

    return {
      updatedSceneIdx,
      deletedSceneIdx,
      deletedActIdx,
      deletedSeqIdx,
      newScenesBySeq,
      newActs,
      unmatchedNewScenes,
    };
  }, [pendingProposal, script.acts]);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(WIDTH_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed)) {
          setWidth(clampWidth(parsed));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistWidth = React.useCallback((nextWidth: number) => {
    const clamped = clampWidth(nextWidth);
    setWidth(clamped);
    try {
      window.localStorage.setItem(WIDTH_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleResizeStart = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = width;
      setIsResizing(true);

      let latestWidth = startWidth;

      const onMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        latestWidth = clampWidth(startWidth + delta);
        setWidth(latestWidth);
      };

      const onMouseUp = () => {
        setIsResizing(false);
        persistWidth(latestWidth);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [width, persistWidth],
  );

  const allScenes = script.acts.flatMap((act) =>
    act.sequences.flatMap((seq) => seq.scenes),
  );

  // Determine the current target Act and Sequence for quick-add buttons
  const activeContext = React.useMemo(() => {
    for (const act of script.acts) {
      for (const seq of act.sequences) {
        if (seq.scenes.some((sc) => sc.id === activeSceneId)) {
          return { actId: act.id, sequenceId: seq.id };
        }
      }
    }
    const fallbackAct = script.acts[script.acts.length - 1];
    const fallbackSeq = fallbackAct?.sequences[fallbackAct.sequences.length - 1];
    return {
      actId: fallbackAct?.id ?? null,
      sequenceId: fallbackSeq?.id ?? null,
    };
  }, [script.acts, activeSceneId]);

  const normalizedFilter = filter.trim().toLowerCase();

  const allCollapsed =
    script.acts.length > 0 &&
    script.acts.every((act) => Boolean(collapsedActs[act.id]));

  function toggleAll() {
    if (allCollapsed) {
      setCollapsedActs({});
      setCollapsedSeqs({});
    } else {
      const nextActs: Record<string, boolean> = {};
      for (const act of script.acts) nextActs[act.id] = true;
      setCollapsedActs(nextActs);
    }
  }

  function toggleAct(actId: string) {
    setCollapsedActs((prev) => ({ ...prev, [actId]: !prev[actId] }));
  }

  function toggleSeq(seqId: string) {
    setCollapsedSeqs((prev) => ({ ...prev, [seqId]: !prev[seqId] }));
  }

  function handleAddSequenceForAct(actId: string) {
    setCollapsedActs((prev) => ({ ...prev, [actId]: false }));
    void onAddSequence(actId);
  }

  function handleAddSceneForSequence(actId: string, sequenceId: string) {
    setCollapsedActs((prev) => ({ ...prev, [actId]: false }));
    setCollapsedSeqs((prev) => ({ ...prev, [sequenceId]: false }));
    void onAddScene(actId, sequenceId);
  }

  function handleDrop(targetSceneId: string) {
    setDragOverId(null);
    if (!draggedId || draggedId === targetSceneId) return;
    const ids = allScenes.map((s) => s.id);
    const fromIndex = ids.indexOf(draggedId);
    const toIndex = ids.indexOf(targetSceneId);
    if (fromIndex === -1 || toIndex === -1) return;

    const reordered = [...ids];
    const [moved] = reordered.splice(fromIndex, 1);
    if (!moved) return;
    reordered.splice(toIndex, 0, moved);
    setDraggedId(null);
    onReorderScenes(reordered);
  }

  return (
    <aside
      style={{ width }}
      className="relative flex shrink-0 flex-col border-r border-border-subtle bg-surface select-none"
    >
      {/* Explorer Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Structure
            </span>
            <span className="rounded-full border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
              {allScenes.length}
            </span>
          </div>
          <p
            className="mt-0.5 truncate font-serif text-sm text-ink-primary"
            title={script.title}
          >
            {script.title}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => persistWidth(width - WIDTH_STEP)}
            disabled={width <= MIN_WIDTH}
            title="Decrease sidebar width"
            aria-label="Decrease sidebar width"
            className="rounded-sm p-1 text-ink-muted transition-colors hover:bg-elevated hover:text-ink-primary disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => persistWidth(width + WIDTH_STEP)}
            disabled={width >= MAX_WIDTH}
            title="Increase sidebar width"
            aria-label="Increase sidebar width"
            className="rounded-sm p-1 text-ink-muted transition-colors hover:bg-elevated hover:text-ink-primary disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleAll}
            title={allCollapsed ? "Expand all acts" : "Collapse all acts"}
            aria-label={allCollapsed ? "Expand all acts" : "Collapse all acts"}
            className="rounded-sm p-1 text-ink-muted transition-colors hover:bg-elevated hover:text-ink-primary cursor-pointer"
          >
            {allCollapsed ? (
              <ChevronsUpDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronsDownUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Hierarchy Quick-Add Buttons (Act -> Sequence -> Scene) */}
      <div className="grid grid-cols-3 gap-1 border-b border-border-subtle/70 px-2.5 py-2">
        <button
          type="button"
          onClick={() => void onAddAct()}
          title="Add new Act"
          className="flex items-center justify-center gap-1 rounded-sm border border-border-subtle bg-elevated px-1.5 py-1 text-[11px] font-medium text-ink-primary transition-colors hover:border-accent-ink/50 hover:bg-surface cursor-pointer"
        >
          <Plus className="h-3 w-3 shrink-0 text-accent-ink" />
          <span className="truncate">Act</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeContext.actId) {
              handleAddSequenceForAct(activeContext.actId);
            }
          }}
          disabled={!activeContext.actId}
          title="Add new Sequence"
          className="flex items-center justify-center gap-1 rounded-sm border border-border-subtle bg-elevated px-1.5 py-1 text-[11px] font-medium text-ink-primary transition-colors hover:border-accent-ink/50 hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <Plus className="h-3 w-3 shrink-0 text-accent-ink" />
          <span className="truncate">Sequence</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeContext.actId && activeContext.sequenceId) {
              handleAddSceneForSequence(
                activeContext.actId,
                activeContext.sequenceId,
              );
            }
          }}
          disabled={!activeContext.actId || !activeContext.sequenceId}
          title="Add new Scene"
          className="flex items-center justify-center gap-1 rounded-sm border border-border-subtle bg-elevated px-1.5 py-1 text-[11px] font-medium text-ink-primary transition-colors hover:border-accent-ink/50 hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <Plus className="h-3 w-3 shrink-0 text-accent-ink" />
          <span className="truncate">Scene</span>
        </button>
      </div>

      {/* Quick Scene Filter */}
      <div className="border-b border-border-subtle/70 px-2.5 py-2">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2 h-3 w-3 text-ink-muted" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter scenes..."
            className="h-7 w-full rounded-sm border border-border-subtle bg-elevated pl-7 pr-6 text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent-ink focus:outline-none"
          />
          {filter ? (
            <button
              type="button"
              onClick={() => setFilter("")}
              aria-label="Clear filter"
              className="absolute right-1.5 text-ink-muted hover:text-ink-primary cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Collapsible Act -> Sequence -> Scene Tree */}
      <div className="flex-1 overflow-y-auto px-1.5 py-2">
        {script.acts.map((act) => {
          const actSceneCount = act.sequences.reduce(
            (sum, s) => sum + s.scenes.length,
            0,
          );
          const isActCollapsed =
            !normalizedFilter && Boolean(collapsedActs[act.id]);

          const visibleSequences = normalizedFilter
            ? act.sequences.filter((seq) =>
                seq.scenes.some((sc) =>
                  sc.heading.toLowerCase().includes(normalizedFilter),
                ),
              )
            : act.sequences;

          if (normalizedFilter && visibleSequences.length === 0) return null;

          const isActDeleted = pendingMeta.deletedActIdx.has(act.id);

          return (
            <div key={act.id} className="mb-1.5">
              {/* Act Row */}
              <div
                className={cn(
                  "group flex items-center gap-1 rounded-sm px-1.5 py-1.5 transition-colors",
                  isActDeleted
                    ? "border-l-2 border-red-500 bg-red-500/12 text-red-700 dark:text-red-300"
                    : "hover:bg-elevated/70",
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (isActDeleted) {
                      setActiveReviewIndex(pendingMeta.deletedActIdx.get(act.id)!);
                    } else {
                      toggleAct(act.id);
                    }
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                  title={isActDeleted ? `${act.title} (Marked for deletion)` : act.title}
                >
                  {isActCollapsed ? (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  )}
                  {isActCollapsed ? (
                    <Folder className="h-3.5 w-3.5 shrink-0 text-accent-ink/80" />
                  ) : (
                    <FolderOpen className="h-3.5 w-3.5 shrink-0 text-accent-ink" />
                  )}
                  <span
                    className={cn(
                      "flex-1 truncate text-[11px] font-semibold uppercase tracking-wide",
                      isActDeleted ? "line-through text-red-700 dark:text-red-300" : "text-ink-primary",
                    )}
                  >
                    {act.title}
                  </span>
                  {isActDeleted ? (
                    <span className="shrink-0 font-mono text-[9px] font-bold text-red-600 dark:text-red-400">
                      DEL
                    </span>
                  ) : (
                    <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                      {actSceneCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleAddSequenceForAct(act.id)}
                  title={`Add sequence to ${act.title}`}
                  aria-label={`Add sequence to ${act.title}`}
                  className="shrink-0 rounded-xs p-0.5 text-ink-muted opacity-60 transition-opacity hover:bg-surface hover:text-ink-primary group-hover:opacity-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Sequences inside Act */}
              {!isActCollapsed ? (
                <div className="ml-3 mt-0.5 space-y-0.5 border-l border-border-subtle/80 pl-1.5">
                  {visibleSequences.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => handleAddSequenceForAct(act.id)}
                      className="flex w-full items-center gap-1.5 rounded-sm px-2 py-1 text-[11px] text-ink-muted transition-colors hover:bg-elevated/60 hover:text-ink-primary cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add sequence</span>
                    </button>
                  ) : (
                    visibleSequences.map((seq) => {
                      const isSeqCollapsed =
                        !normalizedFilter && Boolean(collapsedSeqs[seq.id]);
                      const visibleScenes = normalizedFilter
                        ? seq.scenes.filter((sc) =>
                            sc.heading.toLowerCase().includes(normalizedFilter),
                          )
                        : seq.scenes;

                      return (
                        <div key={seq.id}>
                          {/* Sequence Row */}
                          <div className="group flex items-center gap-1 rounded-sm px-1 py-1 transition-colors hover:bg-elevated/60">
                            <button
                              type="button"
                              onClick={() => toggleSeq(seq.id)}
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                              title={seq.title}
                            >
                              {isSeqCollapsed ? (
                                <ChevronRight className="h-3 w-3 shrink-0 text-ink-muted" />
                              ) : (
                                <ChevronDown className="h-3 w-3 shrink-0 text-ink-muted" />
                              )}
                              <Layers className="h-3 w-3 shrink-0 text-ink-muted" />
                              <span className="truncate text-xs font-medium text-ink-secondary group-hover:text-ink-primary">
                                {seq.title}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                                ({seq.scenes.length})
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleAddSceneForSequence(act.id, seq.id)
                              }
                              title={`Add scene to ${seq.title}`}
                              aria-label={`Add scene to ${seq.title}`}
                              className="shrink-0 rounded-xs p-0.5 text-ink-muted opacity-60 transition-opacity hover:bg-surface hover:text-ink-primary group-hover:opacity-100 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* Scenes inside Sequence */}
                          {!isSeqCollapsed ? (
                            <div className="ml-2.5 mt-0.5 space-y-0.5 border-l border-border-subtle/70 pl-1.5">
                              {visibleScenes.length === 0 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAddSceneForSequence(act.id, seq.id)
                                  }
                                  className="flex w-full items-center gap-1.5 rounded-sm px-2 py-1 text-[11px] text-ink-muted transition-colors hover:bg-elevated/60 hover:text-ink-primary cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                  <span>Add scene</span>
                                </button>
                              ) : (
                                visibleScenes.map((scene) => {
                                  const isActive = scene.id === activeSceneId;
                                  const isDragOver = dragOverId === scene.id;
                                  const updateIdx = pendingMeta.updatedSceneIdx.get(scene.id);
                                  const deleteIdx = pendingMeta.deletedSceneIdx.get(scene.id);
                                  const isUpdated = updateIdx !== undefined;
                                  const isDeleted = deleteIdx !== undefined;

                                  return (
                                    <button
                                      key={scene.id}
                                      type="button"
                                      draggable
                                      onDragStart={() => setDraggedId(scene.id)}
                                      onDragOver={(e) => {
                                        e.preventDefault();
                                        if (dragOverId !== scene.id) {
                                          setDragOverId(scene.id);
                                        }
                                      }}
                                      onDragLeave={() => {
                                        if (dragOverId === scene.id) {
                                          setDragOverId(null);
                                        }
                                      }}
                                      onDragEnd={() => {
                                        setDraggedId(null);
                                        setDragOverId(null);
                                      }}
                                      onDrop={() => handleDrop(scene.id)}
                                      onClick={() => {
                                        if (isDeleted) {
                                          setActiveReviewIndex(deleteIdx);
                                        } else if (isUpdated) {
                                          setActiveReviewIndex(updateIdx);
                                        } else {
                                          setActiveReviewIndex(null);
                                          onSelectScene(scene);
                                        }
                                      }}
                                      title={
                                        isDeleted
                                          ? `${scene.heading} (Pending deletion)`
                                          : isUpdated
                                            ? `${scene.heading} (Pending AI update)`
                                            : scene.heading
                                      }
                                      className={cn(
                                        "group relative flex w-full items-center gap-1.5 rounded-sm px-1.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                                        isDeleted
                                          ? "border-l-2 border-red-500 bg-red-500/12 text-red-700 dark:text-red-300"
                                          : isUpdated
                                            ? "border-l-2 border-emerald-400 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                                            : isActive
                                              ? "bg-elevated font-medium text-ink-primary shadow-2xs before:absolute before:bottom-1 before:left-0 before:top-1 before:w-0.5 before:rounded-full before:bg-accent-ink"
                                              : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                                        isDragOver && "ring-1 ring-accent-ink",
                                      )}
                                    >
                                      <GripVertical className="h-3 w-3 shrink-0 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100" />
                                      <FileText
                                        className={cn(
                                          "h-3 w-3 shrink-0",
                                          isDeleted
                                            ? "text-red-600 dark:text-red-400"
                                            : isUpdated
                                              ? "text-emerald-600 dark:text-emerald-400"
                                              : isActive
                                                ? "text-accent-ink"
                                                : "text-ink-muted",
                                        )}
                                      />
                                      <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                                        {scene.sceneNumber ??
                                          scene.orderIndex + 1}
                                      </span>
                                      <span
                                        className={cn(
                                          "min-w-0 flex-1 truncate",
                                          isDeleted && "line-through",
                                        )}
                                      >
                                        {scene.heading}
                                      </span>
                                      {isDeleted ? (
                                        <span className="shrink-0 font-mono text-[9px] font-bold text-red-600 dark:text-red-400">
                                          DEL
                                        </span>
                                      ) : isUpdated ? (
                                        <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
                                          M
                                        </span>
                                      ) : null}
                                    </button>
                                  );
                                })
                              )}
                              {/* Virtual green rows for newly proposed scenes in this sequence */}
                              {(pendingMeta.newScenesBySeq.get(seq.id) ?? []).map(
                                (ns) => (
                                  <button
                                    key={`pending-new-scene-${ns.index}`}
                                    type="button"
                                    onClick={() => setActiveReviewIndex(ns.index)}
                                    title={`${ns.heading} (New scene proposed by AI)`}
                                    className="flex w-full items-center gap-1.5 rounded-sm border-l-2 border-emerald-600 bg-emerald-500/18 px-1.5 py-1.5 text-left text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-500/25 dark:text-emerald-200 cursor-pointer"
                                  >
                                    <Plus className="h-3 w-3 shrink-0 text-emerald-700 dark:text-emerald-300" />
                                    <span className="min-w-0 flex-1 truncate">
                                      {ns.heading}
                                    </span>
                                    <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                                      NEW
                                    </span>
                                  </button>
                                ),
                              )}
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              ) : null}
            </div>
          );
        })}

        {/* Virtual green rows for newly proposed Acts & unmatched New Scenes */}
        {pendingMeta.newActs.map((na) => (
          <div key={`pending-new-act-${na.index}`} className="mb-1.5">
            <button
              type="button"
              onClick={() => setActiveReviewIndex(na.index)}
              className="flex w-full items-center gap-1.5 rounded-sm border-l-2 border-emerald-600 bg-emerald-500/18 px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-emerald-900 transition-colors hover:bg-emerald-500/25 dark:text-emerald-200 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" />
              <span className="min-w-0 flex-1 truncate">{na.title}</span>
              <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                NEW ACT
              </span>
            </button>
            {na.scenes.length > 0 ? (
              <div className="ml-3 mt-0.5 space-y-0.5 border-l border-emerald-500/40 pl-1.5">
                {na.scenes.map((sc) => (
                  <button
                    key={`pending-new-act-scene-${sc.index}`}
                    type="button"
                    onClick={() => setActiveReviewIndex(sc.index)}
                    className="flex w-full items-center gap-1.5 rounded-sm border-l-2 border-emerald-600 bg-emerald-500/15 px-1.5 py-1.5 text-left text-xs font-medium text-emerald-900 hover:bg-emerald-500/25 dark:text-emerald-200 cursor-pointer"
                  >
                    <Plus className="h-3 w-3 shrink-0 text-emerald-700 dark:text-emerald-300" />
                    <span className="min-w-0 flex-1 truncate">{sc.heading}</span>
                    <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                      NEW
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}

        {pendingMeta.unmatchedNewScenes.map((ns) => (
          <button
            key={`pending-unmatched-scene-${ns.index}`}
            type="button"
            onClick={() => setActiveReviewIndex(ns.index)}
            className="mb-1 flex w-full items-center gap-1.5 rounded-sm border-l-2 border-emerald-600 bg-emerald-500/18 px-2 py-1.5 text-left text-xs font-medium text-emerald-900 hover:bg-emerald-500/25 dark:text-emerald-200 cursor-pointer"
          >
            <Plus className="h-3 w-3 shrink-0 text-emerald-700 dark:text-emerald-300" />
            <span className="min-w-0 flex-1 truncate">{ns.heading}</span>
            <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
              NEW
            </span>
          </button>
        ))}
      </div>

      {/* Drag-to-resize handle on right edge */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize structure sidebar"
        title="Drag to resize (double-click to reset)"
        onMouseDown={handleResizeStart}
        onDoubleClick={() => persistWidth(DEFAULT_WIDTH)}
        className={cn(
          "absolute bottom-0 right-0 top-0 z-10 w-1.5 translate-x-1/2 cursor-col-resize transition-colors hover:bg-accent-ink/40",
          isResizing && "bg-accent-ink/60",
        )}
      />
    </aside>
  );
}
