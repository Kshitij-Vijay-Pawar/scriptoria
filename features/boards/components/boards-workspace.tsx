"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUp,
  Check,
  FileText,
  GitBranch,
  LayoutDashboard,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { VisualBoard, VisualBoardType } from "@/lib/db/schema";
import type { CopilotAction } from "@/lib/ai/copilot-actions";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Skeleton,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  BOARD_TYPE_CATALOG,
  type StructuredGraphState,
} from "../board-engine-helpers";
import {
  ExcalidrawBoard,
  type ExcalidrawBoardState,
} from "./excalidraw-board";
import { StructuredGraphCanvas } from "./structured-graph-canvas";
import { TimelineBoard } from "./timeline-board";

export interface BoardsWorkspaceProps {
  projectId: string;
}

function getBoardTypeLabel(boardType: VisualBoardType): string {
  return (
    BOARD_TYPE_CATALOG.find((item) => item.type === boardType)?.label ??
    "Story Board"
  );
}

export function BoardsWorkspace({ projectId }: BoardsWorkspaceProps) {
  const queryClient = useQueryClient();
  const [activeBoardId, setActiveBoardId] = React.useState<string | null>(null);
  const [pagesOpen, setPagesOpen] = React.useState(true);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newType, setNewType] = React.useState<VisualBoardType>("main");
  const [renamingId, setRenamingId] = React.useState<string | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [aiOpen, setAiOpen] = React.useState(false);
  const [aiPrompt, setAiPrompt] = React.useState("/draw ");
  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);
  const [aiProse, setAiProse] = React.useState<string | null>(null);
  const [pendingBoardActions, setPendingBoardActions] = React.useState<
    CopilotAction[]
  >([]);
  const [applyingAi, setApplyingAi] = React.useState(false);
  const [aiSuccessMsg, setAiSuccessMsg] = React.useState<string | null>(null);
  const [boardRevision, setBoardRevision] = React.useState(0);

  const { data: boards = [], isLoading } = useQuery({
    queryKey: ["project-boards", projectId],
    queryFn: async (): Promise<VisualBoard[]> => {
      const res = await fetch(`/api/projects/${projectId}/boards`);
      if (!res.ok) return [];
      const body = (await res.json()) as { boards: VisualBoard[] };
      return body.boards;
    },
  });

  const mainBoardId = React.useMemo(() => {
    if (boards.length === 0) return null;
    const explicitMain = boards.find((b) => b.boardType === "main");
    return explicitMain?.id ?? boards[0]!.id;
  }, [boards]);

  const activeBoard = React.useMemo(() => {
    if (boards.length === 0) return null;
    if (activeBoardId) {
      return boards.find((b) => b.id === activeBoardId) ?? boards[0]!;
    }
    return boards[0]!;
  }, [boards, activeBoardId]);

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/boards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim() || `Board ${boards.length + 1}`,
          boardType: newType,
        }),
      });
      if (!res.ok) throw new Error("Failed to create board");
      return (await res.json()) as { board: VisualBoard };
    },
    onSuccess: ({ board }) => {
      setNewTitle("");
      setCreateOpen(false);
      setActiveBoardId(board.id);
      void queryClient.invalidateQueries({
        queryKey: ["project-boards", projectId],
      });
    },
  });

  const renameMutation = useMutation({
    mutationFn: async ({
      boardId,
      title,
    }: {
      boardId: string;
      title: string;
    }) => {
      const res = await fetch(`/api/projects/${projectId}/boards/${boardId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() }),
      });
      if (!res.ok) throw new Error("Failed to rename board");
    },
    onSuccess: () => {
      setRenamingId(null);
      setRenameValue("");
      void queryClient.invalidateQueries({
        queryKey: ["project-boards", projectId],
      });
    },
  });

  const saveTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const handleSaveCanvasState = React.useCallback(
    (boardId: string, nextState: Record<string, unknown>) => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        void fetch(`/api/projects/${projectId}/boards/${boardId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ canvasStateJson: nextState }),
        });
      }, 450);
    },
    [projectId],
  );

  const deleteMutation = useMutation({
    mutationFn: async (boardId: string) => {
      await fetch(`/api/projects/${projectId}/boards/${boardId}`, {
        method: "DELETE",
      });
    },
    onSuccess: (_data, deletedId) => {
      if (activeBoardId === deletedId) {
        setActiveBoardId(null);
      }
      void queryClient.invalidateQueries({
        queryKey: ["project-boards", projectId],
      });
    },
  });

  async function handleRunAiDraw(overridePrompt?: string) {
    const promptText = (overridePrompt ?? aiPrompt).trim();
    if (!promptText || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    setAiSuccessMsg(null);
    setAiProse(null);
    setPendingBoardActions([]);

    try {
      const res = await fetch("/api/ai/boards/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          activeBoardId: activeBoard?.id ?? null,
          prompt: promptText,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        prose?: string;
        actions?: CopilotAction[];
      };
      if (!res.ok) {
        setAiError(data.error || `AI draw failed (${res.status})`);
        return;
      }
      setAiProse(data.prose ?? null);
      setPendingBoardActions(data.actions ?? []);
      if (data.error) {
        setAiError(data.error);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI draw request failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleApproveBoardActions(actionsToApply: CopilotAction[]) {
    if (actionsToApply.length === 0 || applyingAi) return;
    // Cancel any pending debounced canvas save so old canvas cannot overwrite AI drawing
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    setApplyingAi(true);
    setAiError(null);
    setAiSuccessMsg(null);
    try {
      const res = await fetch("/api/ai/copilot/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          actions: actionsToApply,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        appliedCount?: number;
        updatedBoards?: {
          createdBoardIds?: string[];
          modifiedBoardIds?: string[];
          deletedBoardIds?: string[];
        };
      };
      if (!res.ok) {
        setAiError(data.error || `Failed to save board changes (${res.status})`);
        return;
      }
      // Wait for fresh board JSON from DB BEFORE remounting Excalidraw / Graph canvas
      await queryClient.refetchQueries({
        queryKey: ["project-boards", projectId],
      });
      const createdId = data.updatedBoards?.createdBoardIds?.[0];
      const deletedIds = data.updatedBoards?.deletedBoardIds ?? [];
      if (createdId) {
        setActiveBoardId(createdId);
      } else if (activeBoard && deletedIds.includes(activeBoard.id)) {
        setActiveBoardId(null);
      }
      setBoardRevision((r) => r + 1);
      setPendingBoardActions([]);
      setAiPrompt("/draw ");
      setAiSuccessMsg("Drawing applied & saved to board.");
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Failed to save board changes",
      );
    } finally {
      setApplyingAi(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[520px] w-full" />
      </div>
    );
  }

  return (
    <div className="-mx-6 -my-8 flex h-[calc(100vh-3.5rem)] flex-col">
      {/* Top Toolbar */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle bg-elevated px-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setPagesOpen((v) => !v)}
            className="rounded-md p-1.5 text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary cursor-pointer"
            title={pagesOpen ? "Hide board pages" : "Show board pages"}
            aria-label={pagesOpen ? "Hide board pages" : "Show board pages"}
          >
            {pagesOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>
          <LayoutDashboard className="h-4 w-4 shrink-0 text-accent-ink" />
          <span className="truncate font-serif text-base text-ink-primary">
            {activeBoard ? activeBoard.title : "Main Board"}
          </span>
          {activeBoard && activeBoard.id === mainBoardId ? (
            <Badge variant="success">Main</Badge>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {activeBoard ? <Badge>{activeBoard.engine}</Badge> : null}
          <Button
            variant={aiOpen ? "primary" : "secondary"}
            size="sm"
            onClick={() => setAiOpen((v) => !v)}
          >
            {aiLoading || applyingAi ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {aiLoading ? "Drawing..." : applyingAi ? "Saving..." : "AI /draw"}
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Board
          </Button>
        </div>
      </div>

      {/* Main Split: Left Pages Sidebar + Active Board Canvas */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {pagesOpen ? (
          <aside className="flex w-60 shrink-0 flex-col border-r border-border-subtle bg-surface">
            <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Pages ({boards.length})
              </span>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-accent-primary transition-colors hover:bg-elevated cursor-pointer"
                title="Create new board page"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto p-2">
              {boards.map((board) => {
                const isMain = board.id === mainBoardId;
                const isActive = activeBoard?.id === board.id;
                const isRenaming = renamingId === board.id;
                const canDelete = boards.length > 1 && !isMain;

                return (
                  <div
                    key={board.id}
                    className={cn(
                      "group flex items-center justify-between gap-1.5 rounded-md px-2.5 py-2 text-xs transition-colors",
                      isActive
                        ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                        : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                    )}
                  >
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (renameValue.trim()) {
                            renameMutation.mutate({
                              boardId: board.id,
                              title: renameValue,
                            });
                          }
                        }}
                        className="flex min-w-0 flex-1 items-center gap-1"
                      >
                        <input
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              setRenamingId(null);
                              setRenameValue("");
                            }
                          }}
                          className="min-w-0 flex-1 rounded border border-border-strong bg-surface px-1.5 py-0.5 text-xs text-ink-primary focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded p-0.5 text-emerald-600 hover:bg-surface"
                          aria-label="Save name"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(null);
                            setRenameValue("");
                          }}
                          className="rounded p-0.5 text-ink-muted hover:bg-surface"
                          aria-label="Cancel rename"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveBoardId(board.id)}
                          className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer"
                        >
                          <span className="mt-0.5 shrink-0 text-ink-muted">
                            {board.engine === "reactflow" ? (
                              <GitBranch className="h-3.5 w-3.5" />
                            ) : (
                              <FileText className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate">{board.title}</span>
                              {isMain ? (
                                <span className="shrink-0 rounded bg-accent-primary/15 px-1 py-0.2 text-[9px] font-semibold uppercase text-accent-primary">
                                  Main
                                </span>
                              ) : null}
                            </div>
                            <div className="truncate text-[10px] font-normal text-ink-muted">
                              {isMain
                                ? "Default Main Board"
                                : getBoardTypeLabel(board.boardType)}
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(board.id);
                              setRenameValue(board.title);
                            }}
                            className="rounded p-1 text-ink-muted hover:bg-surface hover:text-ink-primary cursor-pointer"
                            title="Rename board"
                            aria-label="Rename board"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          {canDelete ? (
                            <button
                              type="button"
                              onClick={() => deleteMutation.mutate(board.id)}
                              className="rounded p-1 text-ink-muted hover:bg-status-danger/10 hover:text-status-danger cursor-pointer"
                              title="Delete board"
                              aria-label="Delete board"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          ) : null}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="border-t border-border-subtle p-2">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                New Board Page
              </Button>
            </div>
          </aside>
        ) : null}

        {/* Right Board Canvas */}
        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {aiLoading || applyingAi ? (
            <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2">
              <div className="flex items-center gap-2 rounded-full border border-accent-primary/40 bg-surface/95 px-4 py-1.5 text-xs font-medium text-ink-primary shadow-md backdrop-blur-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-primary" />
                <span>
                  {applyingAi
                    ? "Drawing on board..."
                    : "Drawing... AI is preparing your board diagram"}
                </span>
              </div>
            </div>
          ) : null}

          {!activeBoard ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-ink-muted">
              Loading Main Board...
            </div>
          ) : activeBoard.engine === "timeline" ? (
            <TimelineBoard projectId={projectId} />
          ) : activeBoard.engine === "reactflow" ? (
            <StructuredGraphCanvas
              key={`${activeBoard.id}:${boardRevision}`}
              title={activeBoard.title}
              boardType={activeBoard.boardType}
              initialState={
                (activeBoard.canvasStateJson as unknown as StructuredGraphState) ?? {
                  nodes: [],
                  edges: [],
                }
              }
              onSave={(next) =>
                handleSaveCanvasState(
                  activeBoard.id,
                  next as unknown as Record<string, unknown>,
                )
              }
            />
          ) : (
            <ExcalidrawBoard
              key={`${activeBoard.id}:${boardRevision}`}
              initialState={
                (activeBoard.canvasStateJson as unknown as ExcalidrawBoardState) ?? {}
              }
              onSave={(next) =>
                handleSaveCanvasState(
                  activeBoard.id,
                  next as unknown as Record<string, unknown>,
                )
              }
            />
          )}
        </div>

        {/* Right AI /draw Assistant Panel */}
        {aiOpen ? (
          <aside className="flex w-80 shrink-0 flex-col border-l border-border-subtle bg-surface">
            <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                <Sparkles className="h-3.5 w-3.5 text-accent-primary" />
                <span>Board AI (/draw)</span>
              </div>
              <button
                type="button"
                onClick={() => setAiOpen(false)}
                className="rounded p-1 text-ink-muted hover:bg-elevated hover:text-ink-primary cursor-pointer"
                aria-label="Close AI panel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
              <p className="leading-relaxed text-ink-secondary">
                Type <code className="rounded bg-elevated px-1 py-0.5 font-mono text-[11px] text-ink-primary">/draw</code>{" "}
                to draw on <strong>{activeBoard?.title ?? "Main Board"}</strong>, create a new board, update an older board, or delete one. You will always be asked to Accept or Reject before saving.
              </p>

              <div className="flex flex-wrap gap-1.5">
                {[
                  "/draw 3-act beat map from my script",
                  "/draw character relationship diagram",
                  "/draw create a new Conspiracy Board for Act 1 clues",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => {
                      setAiPrompt(sample);
                      void handleRunAiDraw(sample);
                    }}
                    className="rounded-md border border-border-subtle bg-elevated/60 px-2 py-1 text-left text-[11px] text-ink-secondary transition-colors hover:bg-elevated hover:text-ink-primary cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {aiError ? (
                <div className="rounded-lg border border-status-danger/30 bg-status-danger/10 p-2.5 text-[11px] text-status-danger">
                  {aiError}
                </div>
              ) : null}

              {aiLoading ? (
                <div className="flex items-center gap-2.5 rounded-lg border border-accent-primary/35 bg-accent-primary/10 p-3 text-ink-primary">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent-primary" />
                  <div>
                    <div className="font-semibold">Drawing...</div>
                    <div className="text-[11px] text-ink-secondary">
                      Reading story context &amp; laying out cards and arrows...
                    </div>
                  </div>
                </div>
              ) : null}

              {aiSuccessMsg ? (
                <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/12 p-2.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>{aiSuccessMsg}</span>
                </div>
              ) : null}

              {aiProse ? (
                <div className="rounded-lg border border-border-subtle bg-elevated/40 p-2.5 leading-relaxed text-ink-primary whitespace-pre-wrap">
                  {aiProse}
                </div>
              ) : null}

              {pendingBoardActions.length > 0 ? (
                <div className="overflow-hidden rounded-xl border border-accent-primary/35 bg-elevated/50">
                  <div className="border-b border-border-subtle px-3 py-2 text-[11px] font-semibold text-ink-primary">
                    Permission Required ({pendingBoardActions.length}{" "}
                    {pendingBoardActions.length === 1 ? "change" : "changes"})
                  </div>

                  <div className="divide-y divide-border-subtle/70">
                    {pendingBoardActions.map((act, idx) => {
                      if (
                        act.type !== "create_board" &&
                        act.type !== "update_board" &&
                        act.type !== "delete_board"
                      ) {
                        return null;
                      }
                      const isDelete = act.type === "delete_board";
                      const isNew = act.type === "create_board";
                      const title =
                        act.type === "create_board"
                          ? act.title
                          : act.type === "update_board"
                            ? act.newTitle || act.boardTitle || "Board"
                            : act.boardTitle || "Board";
                      const nodeCount =
                        act.type !== "delete_board"
                          ? act.drawing?.nodes?.length ?? 0
                          : 0;
                      const edgeCount =
                        act.type !== "delete_board"
                          ? act.drawing?.edges?.length ?? 0
                          : 0;

                      return (
                        <div
                          key={idx}
                          className={cn(
                            "p-2.5 border-l-2",
                            isDelete
                              ? "border-red-500 bg-red-500/8"
                              : isNew
                                ? "border-emerald-600 bg-emerald-500/10"
                                : "border-emerald-400 bg-emerald-500/5",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-ink-primary">
                              {title}
                            </span>
                            <span
                              className={cn(
                                "shrink-0 font-mono text-[9px] font-bold",
                                isDelete
                                  ? "text-red-700 dark:text-red-300"
                                  : "text-emerald-700 dark:text-emerald-300",
                              )}
                            >
                              {isDelete
                                ? "DELETE BOARD"
                                : isNew
                                  ? "NEW BOARD"
                                  : "DRAW / UPDATE"}
                            </span>
                          </div>
                          {act.summary ? (
                            <p className="mt-1 text-[11px] text-ink-secondary">
                              {act.summary}
                            </p>
                          ) : null}
                          {nodeCount > 0 ? (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                                {nodeCount} {nodeCount === 1 ? "item" : "items"}
                              </span>
                              {edgeCount > 0 ? (
                                <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                                  {edgeCount}{" "}
                                  {edgeCount === 1 ? "arrow" : "arrows"}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border-subtle bg-surface/70 px-3 py-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={applyingAi}
                      onClick={() => {
                        setPendingBoardActions([]);
                        setAiProse(null);
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={applyingAi}
                      onClick={() =>
                        void handleApproveBoardActions(pendingBoardActions)
                      }
                    >
                      {applyingAi ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      Accept &amp; Save
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRunAiDraw();
              }}
              className="border-t border-border-subtle p-2.5"
            >
              <div className="flex items-end gap-1.5 rounded-lg border border-border-subtle bg-elevated/60 p-1.5 focus-within:border-accent-primary/60">
                <textarea
                  rows={2}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleRunAiDraw();
                    }
                  }}
                  placeholder="/draw map out Act 1 beats..."
                  className="min-w-0 flex-1 resize-none bg-transparent px-1.5 py-1 text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={aiLoading || !aiPrompt.trim()}
                  aria-label="Run AI draw"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </form>
          </aside>
        ) : null}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Create New Board Page</DialogTitle>
          <DialogDescription>
            Add another board to this project. Scriptoria automatically selects
            the right canvas engine (Freeform, Structured Graph, or Timeline).
          </DialogDescription>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="mt-4 space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Board Title
              </label>
              <Input
                required
                placeholder="e.g. Act 1 Investigation Board"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Board Type
              </label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as VisualBoardType)}
                className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm text-ink-primary"
              >
                {BOARD_TYPE_CATALOG.map((meta) => (
                  <option key={meta.type} value={meta.type}>
                    {meta.label} ({meta.engine})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating..." : "Create Board"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
