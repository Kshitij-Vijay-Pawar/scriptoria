"use client";

import * as React from "react";
import { Download, History, Maximize2, Minimize2, Sparkles } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { JSONContent } from "@tiptap/react";
import type { Scene, Script } from "@/lib/db/schema";
import {
  clearOfflineSceneDraft,
  loadOfflineSceneDraft,
  saveOfflineSceneDraft,
} from "@/lib/screenplay/offline-buffer";
import {
  PerSceneSaveQueue,
  type SceneSaveTransportResult,
} from "@/lib/screenplay/save-queue";
import type { ScriptTree } from "@/lib/screenplay/script.service";
import type { SaveStatus } from "@/lib/screenplay/types";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { useCopilotStore } from "@/stores/copilot-store";
import { useEditorStore } from "@/stores/use-editor-store";
import { AICopilotPanel } from "@/features/ai/components/ai-copilot-panel";
import { ActSequenceTree } from "./act-sequence-tree";
import { ExportPdfModal } from "./export-pdf-modal";
import { SaveStatusIndicator } from "./save-status-indicator";
import { SceneInspector } from "./scene-inspector";
import { ScreenplayCanvas } from "./screenplay-canvas";
import { VersionHistoryDrawer } from "./version-history-drawer";

export interface ScreenplayWorkspaceProps {
  projectId: string;
}

export function ScreenplayWorkspace({ projectId }: ScreenplayWorkspaceProps) {
  const queryClient = useQueryClient();
  const focusMode = useEditorStore((state) => state.focusMode);
  const toggleFocusMode = useEditorStore((state) => state.toggleFocusMode);
  const copilotOpen = useCopilotStore((state) => state.isOpen);
  const toggleCopilot = useCopilotStore((state) => state.toggleOpen);

  const [activeSceneId, setActiveSceneId] = React.useState<string | null>(null);
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>("saved");
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [sceneVersionsMap, setSceneVersionsMap] = React.useState<
    Record<string, number>
  >({});

  // Load or auto-create the project's primary script
  const { data: script, isLoading, error } = useQuery({
    queryKey: ["project-script-tree", projectId],
    queryFn: async (): Promise<ScriptTree> => {
      const listRes = await fetch(`/api/projects/${projectId}/scripts`);
      if (!listRes.ok) throw new Error("Failed to load project scripts");
      const { scripts: existing } = (await listRes.json()) as {
        scripts: Script[];
      };

      if (existing.length === 0) {
        const createRes = await fetch(`/api/projects/${projectId}/scripts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Untitled Screenplay" }),
        });
        if (!createRes.ok) throw new Error("Failed to initialize script");
        const { script: created } = (await createRes.json()) as {
          script: ScriptTree;
        };
        return created;
      }

      const firstScriptId = existing[0]!.id;
      const treeRes = await fetch(`/api/scripts/${firstScriptId}`);
      if (!treeRes.ok) throw new Error("Failed to load script tree");
      const { script: tree } = (await treeRes.json()) as { script: ScriptTree };
      return tree;
    },
  });

  const allScenes = React.useMemo(() => {
    if (!script) return [];
    return script.acts.flatMap((act) =>
      act.sequences.flatMap((seq) => seq.scenes),
    );
  }, [script]);

  const activeScene = React.useMemo<Scene | null>(() => {
    if (allScenes.length === 0) return null;
    if (activeSceneId) {
      return allScenes.find((s) => s.id === activeSceneId) ?? allScenes[0]!;
    }
    return allScenes[0]!;
  }, [allScenes, activeSceneId]);

  // Keyboard shortcut: Ctrl+Shift+F for Focus Mode
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFocusMode();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleFocusMode]);

  const [saveQueue] = React.useState(
    () =>
      new PerSceneSaveQueue(
      async (payload): Promise<SceneSaveTransportResult> => {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          return { ok: false, offline: true, error: "Offline" };
        }
        try {
          const res = await fetch(`/api/scenes/${payload.sceneId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              heading: payload.heading,
              screenplayBlocks: payload.screenplayBlocks,
              expectedVersion: payload.expectedVersion,
            }),
          });

          if (res.status === 409) {
            const body = (await res.json()) as { latest: Scene };
            return {
              ok: false,
              conflict: true,
              latestVersion: body.latest.version,
              latestHeading: body.latest.heading,
              latestBlocks: body.latest.screenplayBlocks as unknown as JSONContent,
            };
          }

          if (!res.ok) {
            return { ok: false, error: `Save failed (${res.status})` };
          }

          const { scene } = (await res.json()) as { scene: Scene };
          await clearOfflineSceneDraft(payload.sceneId);
          return {
            ok: true,
            version: scene.version,
            updatedAt: String(scene.updatedAt),
          };
        } catch {
          return { ok: false, offline: true, error: "Network error" };
        }
      },
      (sceneId, status, meta) => {
        setSaveStatus(status);
        if (meta?.version !== undefined) {
          setSceneVersionsMap((prev) => ({
            ...prev,
            [sceneId]: meta.version!,
          }));
        }
      },
    ),
  );

  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleSceneChange(content: JSONContent, heading: string) {
    if (!activeScene) return;
    const currentVersion =
      sceneVersionsMap[activeScene.id] ?? activeScene.version;

    setSaveStatus("unsaved");

    // Mirror immediately to IndexedDB offline buffer
    void saveOfflineSceneDraft({
      sceneId: activeScene.id,
      baseVersion: currentVersion,
      heading,
      screenplayBlocks: content,
      savedAt: new Date().toISOString(),
      synced: false,
    });

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void saveQueue.enqueue({
        sceneId: activeScene.id,
        heading,
        screenplayBlocks: content,
        expectedVersion: currentVersion,
      });
    }, 600);
  }

  // Check for unsaved offline draft on scene load
  React.useEffect(() => {
    if (!activeScene) return;
    void loadOfflineSceneDraft(activeScene.id).then((draft) => {
      if (draft && !draft.synced) {
        setSaveStatus("offline");
      }
    });
  }, [activeScene]);

  async function handleAddScene(actId: string, sequenceId: string) {
    if (!script) return;
    const res = await fetch(`/api/scripts/${script.id}/scenes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actId,
        sequenceId,
        heading: "INT. NEW SCENE - DAY",
      }),
    });
    if (res.ok) {
      const { scene } = (await res.json()) as { scene: Scene };
      setActiveSceneId(scene.id);
      void queryClient.invalidateQueries({
        queryKey: ["project-script-tree", projectId],
      });
    }
  }

  async function handleReorderScenes(orderedSceneIds: string[]) {
    if (!script) return;
    await fetch(`/api/scripts/${script.id}/scenes/reorder`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderedScenes: orderedSceneIds.map((id, orderIndex) => ({
          id,
          orderIndex,
        })),
      }),
    });
    void queryClient.invalidateQueries({
      queryKey: ["project-script-tree", projectId],
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  if (error || !script) {
    return (
      <EmptyState
        title="Could not open screenplay"
        description={error instanceof Error ? error.message : "Script not found"}
      />
    );
  }

  return (
    <div className="-mx-6 -my-8 flex h-[calc(100vh-3.5rem)] flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle bg-elevated px-4">
        <div className="flex items-center gap-3">
          <span className="font-serif text-base text-ink-primary">
            {script.title}
          </span>
          <SaveStatusIndicator
            status={saveStatus}
            onResolveConflict={() => {
              void queryClient.invalidateQueries({
                queryKey: ["project-script-tree", projectId],
              });
              setSaveStatus("saved");
            }}
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={copilotOpen ? "primary" : "ghost"}
            size="sm"
            onClick={toggleCopilot}
            disabled={!activeScene}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Copilot
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHistoryOpen(true)}
            disabled={!activeScene}
          >
            <History className="h-3.5 w-3.5" />
            History
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExportOpen(true)}
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleFocusMode}
            title="Toggle Focus Mode (Ctrl+Shift+F)"
            aria-label="Toggle Focus Mode"
          >
            {focusMode ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {!focusMode ? (
          <ActSequenceTree
            script={script}
            activeSceneId={activeScene?.id ?? null}
            onSelectScene={(scene) => setActiveSceneId(scene.id)}
            onAddScene={handleAddScene}
            onReorderScenes={handleReorderScenes}
          />
        ) : null}

        {activeScene ? (
          <ScreenplayCanvas
            sceneId={activeScene.id}
            initialContent={activeScene.screenplayBlocks as unknown as JSONContent}
            onChange={handleSceneChange}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center p-8">
            <EmptyState
              title="No scenes yet"
              description="Add a scene from the Act/Sequence tree to start writing."
            />
          </div>
        )}

        {!focusMode && copilotOpen ? (
          <AICopilotPanel
            projectId={projectId}
            sceneId={activeScene?.id ?? null}
            sceneHeading={activeScene?.heading ?? "Untitled"}
            onAcceptReplace={async (text) => {
              if (!activeScene) return;
              // Always snapshot pre_ai_replace before replacing scene blocks
              await fetch(`/api/scenes/${activeScene.id}/versions`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reason: "pre_ai_replace" }),
              });
              const lines = text.split("\n").filter((l) => l.trim().length > 0);
              const nextDoc: JSONContent = {
                type: "doc",
                content: lines.map((line) => ({
                  type: "action",
                  content: [{ type: "text", text: line }],
                })),
              };
              handleSceneChange(nextDoc, activeScene.heading);
            }}
            onInsertAppend={(text) => {
              if (!activeScene) return;
              const existing = (activeScene.screenplayBlocks as unknown as JSONContent)
                ?.content ?? [];
              const appended = text
                .split("\n")
                .filter((l) => l.trim().length > 0)
                .map((line) => ({
                  type: "action",
                  content: [{ type: "text", text: line }],
                }));
              handleSceneChange(
                { type: "doc", content: [...existing, ...appended] },
                activeScene.heading,
              );
            }}
          />
        ) : !focusMode ? (
          <SceneInspector
            projectId={projectId}
            sceneId={activeScene?.id ?? null}
          />
        ) : null}
      </div>

      <VersionHistoryDrawer
        sceneId={activeScene?.id ?? null}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        onRestored={(restoredScene) => {
          setSceneVersionsMap((prev) => ({
            ...prev,
            [restoredScene.id]: restoredScene.version,
          }));
          void queryClient.invalidateQueries({
            queryKey: ["project-script-tree", projectId],
          });
        }}
      />

      <ExportPdfModal
        scriptId={script.id}
        scriptTitle={script.title}
        open={exportOpen}
        onOpenChange={setExportOpen}
      />
    </div>
  );
}
