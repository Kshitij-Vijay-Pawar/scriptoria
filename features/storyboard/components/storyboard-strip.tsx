"use client";

import * as React from "react";
import { GripVertical, LayoutGrid, Plus } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { StoryboardWithFrames } from "@/lib/visuals/storyboard.service";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";

export function StoryboardStrip({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [draggedFrameId, setDraggedFrameId] = React.useState<string | null>(
    null,
  );
  const [frameModalBoardId, setFrameModalBoardId] = React.useState<
    string | null
  >(null);
  const [shotType, setShotType] = React.useState("WIDE");
  const [cameraMovement, setCameraMovement] = React.useState("");
  const [actionNotes, setActionNotes] = React.useState("");

  const { data: storyboards, isLoading } = useQuery({
    queryKey: ["storyboards", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/storyboards`);
      if (!res.ok) throw new Error("Failed to load storyboards");
      const body = (await res.json()) as {
        storyboards: StoryboardWithFrames[];
      };
      return body.storyboards;
    },
  });

  const addFrameMutation = useMutation({
    mutationFn: async () => {
      if (!frameModalBoardId) return;
      const res = await fetch(`/api/storyboards/${frameModalBoardId}/frames`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shotType, cameraMovement, actionNotes }),
      });
      if (!res.ok) throw new Error("Failed to add frame");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["storyboards", projectId],
      });
      setCameraMovement("");
      setActionNotes("");
      setFrameModalBoardId(null);
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async ({
      storyboardId,
      orderedFrameIds,
    }: {
      storyboardId: string;
      orderedFrameIds: string[];
    }) => {
      await fetch(`/api/storyboards/${storyboardId}/frames/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedFrameIds }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["storyboards", projectId],
      });
    },
  });

  function handleDrop(board: StoryboardWithFrames, targetFrameId: string) {
    if (!draggedFrameId || draggedFrameId === targetFrameId) return;
    const ids = board.frames.map((f) => f.id);
    const from = ids.indexOf(draggedFrameId);
    const to = ids.indexOf(targetFrameId);
    if (from === -1 || to === -1) return;
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    setDraggedFrameId(null);
    reorderMutation.mutate({ storyboardId: board.id, orderedFrameIds: next });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-serif text-3xl text-ink-primary">Storyboards</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Scene-linked shot lists and drag-and-drop visual frame strips.
      </p>

      <div className="mt-6 space-y-6">
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : !storyboards || storyboards.length === 0 ? (
          <EmptyState
            icon={<LayoutGrid className="h-5 w-5" />}
            title="No storyboards yet"
            description="Create a storyboard linked to a scene to plan camera angles, movement, and visual beats."
          />
        ) : (
          storyboards.map((board) => (
            <section
              key={board.id}
              className="rounded-lg border border-border-subtle bg-elevated p-5"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-serif text-xl text-ink-primary">
                  {board.title}
                </h2>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setFrameModalBoardId(board.id)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Frame
                </Button>
              </div>

              {board.frames.length === 0 ? (
                <p className="mt-3 text-xs text-ink-muted">
                  No frames yet. Add your first shot.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {board.frames.map((frame, idx) => (
                    <div
                      key={frame.id}
                      draggable
                      onDragStart={() => setDraggedFrameId(frame.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDrop(board, frame.id)}
                      className="rounded-md border border-border-subtle bg-surface p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <GripVertical className="h-3.5 w-3.5 text-ink-muted cursor-grab" />
                          <Badge variant="ink">#{idx + 1}</Badge>
                        </div>
                        <Badge>{frame.shotType}</Badge>
                      </div>
                      {frame.cameraMovement ? (
                        <p className="mt-2 text-[11px] font-medium text-ink-secondary">
                          {frame.cameraMovement}
                        </p>
                      ) : null}
                      {frame.actionNotes ? (
                        <p className="mt-1 text-xs text-ink-primary">
                          {frame.actionNotes}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))
        )}
      </div>

      <Dialog
        open={Boolean(frameModalBoardId)}
        onOpenChange={(o) => !o && setFrameModalBoardId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Storyboard Frame</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addFrameMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Shot Type
              </label>
              <Input
                required
                value={shotType}
                onChange={(e) => setShotType(e.target.value)}
                placeholder="WIDE, CLOSE-UP, OTS..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Camera Movement
              </label>
              <Input
                value={cameraMovement}
                onChange={(e) => setCameraMovement(e.target.value)}
                placeholder="Slow dolly in"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Action Notes
              </label>
              <Textarea
                rows={3}
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setFrameModalBoardId(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={addFrameMutation.isPending}>
                Add Frame
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
