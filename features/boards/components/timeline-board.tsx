"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, ArrowRight, Moon, Sun } from "lucide-react";
import type { Scene, Script } from "@/lib/db/schema";
import type { ScriptTree } from "@/lib/screenplay/script.service";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { parseSceneHeading } from "@/features/editor/mentions/scene-heading-parser";

export interface TimelineBoardProps {
  projectId: string;
}

export function TimelineBoard({ projectId }: TimelineBoardProps) {
  const queryClient = useQueryClient();
  const [pendingReorder, setPendingReorder] = React.useState<{
    scriptId: string;
    orderedIds: string[];
    movedHeading: string;
  } | null>(null);
  const [reordering, setReordering] = React.useState(false);

  const { data: script, isLoading } = useQuery({
    queryKey: ["project-script-tree", projectId],
    queryFn: async (): Promise<ScriptTree | null> => {
      const listRes = await fetch(`/api/projects/${projectId}/scripts`);
      if (!listRes.ok) return null;
      const { scripts: existing } = (await listRes.json()) as {
        scripts: Script[];
      };
      if (existing.length === 0) return null;
      const treeRes = await fetch(`/api/scripts/${existing[0]!.id}`);
      if (!treeRes.ok) return null;
      const { script: tree } = (await treeRes.json()) as { script: ScriptTree };
      return tree;
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!script) {
    return (
      <div className="p-8">
        <EmptyState
          title="No screenplay scenes yet"
          description="Create scenes in the Write studio to populate your chronological Story Timeline Board."
        />
      </div>
    );
  }

  const allScenes = script.acts.flatMap((act) =>
    act.sequences.flatMap((seq) => seq.scenes),
  );

  function requestMoveScene(scene: Scene, direction: -1 | 1) {
    const idx = allScenes.findIndex((s) => s.id === scene.id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= allScenes.length) return;

    const nextIds = allScenes.map((s) => s.id);
    const [moved] = nextIds.splice(idx, 1);
    nextIds.splice(targetIdx, 0, moved!);

    setPendingReorder({
      scriptId: script!.id,
      orderedIds: nextIds,
      movedHeading: scene.heading,
    });
  }

  async function confirmReorder() {
    if (!pendingReorder) return;
    setReordering(true);
    try {
      await fetch(`/api/scripts/${pendingReorder.scriptId}/scenes/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderedScenes: pendingReorder.orderedIds.map((id, orderIndex) => ({
            id,
            orderIndex,
          })),
        }),
      });
      void queryClient.invalidateQueries({
        queryKey: ["project-script-tree", projectId],
      });
    } finally {
      setReordering(false);
      setPendingReorder(null);
    }
  }

  return (
    <div className="flex-1 overflow-auto p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-serif text-xl text-ink-primary">
            Story Timeline Board
          </h2>
          <p className="text-xs text-ink-secondary">
            Act swimlanes synced bidirectionally with screenplay scene order.
          </p>
        </div>
        <Badge>{allScenes.length} Scenes</Badge>
      </div>

      <div className="space-y-6">
        {script.acts.map((act) => (
          <section
            key={act.id}
            className="rounded-lg border border-border-subtle bg-surface/60 p-4"
          >
            <h3 className="mb-3 font-serif text-base text-ink-primary">
              {act.title}
            </h3>

            <div className="space-y-3">
              {act.sequences.map((seq) => (
                <div key={seq.id}>
                  <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    {seq.title}
                  </p>
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {seq.scenes.map((scene) => {
                      const parsed = parseSceneHeading(scene.heading);
                      const isNight =
                        parsed.timeOfDay?.includes("NIGHT") ||
                        parsed.timeOfDay?.includes("EVENING");
                      return (
                        <div
                          key={scene.id}
                          className="w-64 shrink-0 rounded-md border border-border-strong bg-elevated p-3 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] uppercase text-ink-muted">
                              {parsed.sceneType ?? "SCENE"}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] text-ink-muted">
                              {isNight ? (
                                <Moon className="h-3 w-3 text-accent-ink" />
                              ) : (
                                <Sun className="h-3 w-3 text-accent-seal" />
                              )}
                              {parsed.timeOfDay ?? "DAY"}
                            </span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 font-mono text-xs font-semibold text-ink-primary">
                            {scene.heading}
                          </p>
                          {scene.synopsis ? (
                            <p className="mt-1 line-clamp-2 text-[11px] text-ink-secondary">
                              {scene.synopsis}
                            </p>
                          ) : null}

                          <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2">
                            <button
                              type="button"
                              onClick={() => requestMoveScene(scene, -1)}
                              className="inline-flex items-center gap-1 text-[11px] text-ink-secondary hover:text-ink-primary cursor-pointer"
                            >
                              <ArrowLeft className="h-3 w-3" />
                              Earlier
                            </button>
                            <button
                              type="button"
                              onClick={() => requestMoveScene(scene, 1)}
                              className="inline-flex items-center gap-1 text-[11px] text-ink-secondary hover:text-ink-primary cursor-pointer"
                            >
                              Later
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <Dialog
        open={Boolean(pendingReorder)}
        onOpenChange={(open) => {
          if (!open) setPendingReorder(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-status-warning" />
            <span>Confirm Screenplay Reorder</span>
          </DialogTitle>
          <DialogDescription>
            Moving <strong>{pendingReorder?.movedHeading}</strong> will update
            the scene order in your screenplay. Please confirm that scene
            dependencies and continuity remain intact.
          </DialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPendingReorder(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={reordering}
              onClick={confirmReorder}
            >
              {reordering ? "Updating..." : "Confirm Reorder"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
