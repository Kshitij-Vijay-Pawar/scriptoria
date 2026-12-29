"use client";

import * as React from "react";
import { GripVertical, Plus } from "lucide-react";
import type { Scene } from "@/lib/db/schema";
import type { ScriptTree } from "@/lib/screenplay/script.service";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface ActSequenceTreeProps {
  script: ScriptTree;
  activeSceneId: string | null;
  onSelectScene: (scene: Scene) => void;
  onAddScene: (actId: string, sequenceId: string) => void;
  onReorderScenes: (orderedSceneIds: string[]) => void;
}

export function ActSequenceTree({
  script,
  activeSceneId,
  onSelectScene,
  onAddScene,
  onReorderScenes,
}: ActSequenceTreeProps) {
  const [draggedId, setDraggedId] = React.useState<string | null>(null);

  const allScenes = script.acts.flatMap((act) =>
    act.sequences.flatMap((seq) => seq.scenes),
  );

  function handleDrop(targetSceneId: string) {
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
    <aside className="flex w-64 shrink-0 flex-col border-r border-border-subtle bg-surface">
      <div className="flex items-center justify-between border-b border-border-subtle px-3.5 py-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Structure
          </p>
          <p className="truncate font-serif text-base text-ink-primary">
            {script.title}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {script.acts.map((act) => (
          <div key={act.id}>
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              {act.title}
            </p>
            <div className="mt-1.5 space-y-3">
              {act.sequences.map((seq) => (
                <div key={seq.id} className="space-y-1">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-xs font-medium text-ink-muted">
                      {seq.title}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => onAddScene(act.id, seq.id)}
                      title="Add scene"
                      aria-label={`Add scene to ${seq.title}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="space-y-0.5">
                    {seq.scenes.map((scene) => {
                      const isActive = scene.id === activeSceneId;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          draggable
                          onDragStart={() => setDraggedId(scene.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleDrop(scene.id)}
                          onClick={() => onSelectScene(scene)}
                          className={cn(
                            "flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs transition-colors cursor-pointer",
                            isActive
                              ? "bg-elevated font-medium text-ink-primary shadow-2xs border border-border-subtle"
                              : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                          )}
                        >
                          <GripVertical className="h-3 w-3 shrink-0 text-ink-muted" />
                          <span className="font-mono text-[10px] text-ink-muted">
                            {scene.sceneNumber ?? scene.orderIndex + 1}
                          </span>
                          <span className="truncate">{scene.heading}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
