"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, Plus, Trash2 } from "lucide-react";
import type { VisualBoard, VisualBoardType } from "@/lib/db/schema";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  EmptyState,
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

export function BoardsWorkspace({ projectId }: BoardsWorkspaceProps) {
  const queryClient = useQueryClient();
  const [activeBoardId, setActiveBoardId] = React.useState<string | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newType, setNewType] = React.useState<VisualBoardType>("main");

  const { data: boards = [], isLoading } = useQuery({
    queryKey: ["project-boards", projectId],
    queryFn: async (): Promise<VisualBoard[]> => {
      const res = await fetch(`/api/projects/${projectId}/boards`);
      if (!res.ok) return [];
      const body = (await res.json()) as { boards: VisualBoard[] };
      return body.boards;
    },
  });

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
          title: newTitle.trim() || "Untitled Board",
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
    onSuccess: () => {
      setActiveBoardId(null);
      void queryClient.invalidateQueries({
        queryKey: ["project-boards", projectId],
      });
    },
  });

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
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle bg-elevated px-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          <LayoutDashboard className="h-4 w-4 shrink-0 text-accent-ink" />
          <span className="font-serif text-base text-ink-primary">
            Visual Story Boards
          </span>
          <div className="ml-3 flex items-center gap-1">
            {boards.map((board) => (
              <button
                key={board.id}
                type="button"
                onClick={() => setActiveBoardId(board.id)}
                className={cn(
                  "rounded-sm px-2.5 py-1 text-xs transition-colors cursor-pointer",
                  activeBoard?.id === board.id
                    ? "bg-surface font-medium text-ink-primary"
                    : "text-ink-secondary hover:bg-surface/60",
                )}
              >
                {board.title}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeBoard ? (
            <>
              <Badge>{activeBoard.engine}</Badge>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteMutation.mutate(activeBoard.id)}
                aria-label="Delete board"
              >
                <Trash2 className="h-3.5 w-3.5 text-status-danger" />
              </Button>
            </>
          ) : null}
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Board
          </Button>
        </div>
      </div>

      {!activeBoard ? (
        <div className="flex flex-1 items-center justify-center p-8">
          <EmptyState
            title="Create your first Visual Story Board"
            description="Launch a Main Story Board, Character Relationship Map, Conspiracy Board, Plot Flowchart, or Story Timeline Board."
            action={
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Create Visual Board
              </Button>
            }
          />
        </div>
      ) : activeBoard.engine === "timeline" ? (
        <TimelineBoard projectId={projectId} />
      ) : activeBoard.engine === "reactflow" ? (
        <StructuredGraphCanvas
          key={activeBoard.id}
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
          key={activeBoard.id}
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Create Visual Story Board</DialogTitle>
          <DialogDescription>
            Choose a board type. Scriptoria automatically selects the right
            canvas engine (Freeform, Structured Graph, or Timeline).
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
