"use client";

import * as React from "react";
import {
  Command,
  Download,
  Eye,
  History,
  Lightbulb,
  ListTree,
  Maximize2,
  Minimize2,
  PanelRight,
  Search,
  Sparkles,
  X,
} from "lucide-react";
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
import { StudioHeaderPortal } from "@/components/layout/studio-header-portal";
import { useCopilotStore } from "@/stores/copilot-store";
import { useEditorStore } from "@/stores/use-editor-store";
import { useAiStatus } from "@/features/ai/hooks/use-ai-status";
import { useWorkspaceStore } from "@/stores/use-workspace-store";
import { AICopilotPanel } from "@/features/ai/components/ai-copilot-panel";
import type { ExtractedMentionRef } from "@/features/editor/mentions/scene-heading-parser";
import { CommandPalette } from "@/features/workspace/components/command-palette";
import { GlobalSearchModal } from "@/features/workspace/components/global-search-modal";
import { IdeaInboxDrawer } from "@/features/workspace/components/idea-inbox-drawer";
import { WorkspaceTabsBar } from "@/features/workspace/components/workspace-tabs-bar";
import { ActSequenceTree } from "./act-sequence-tree";
import { CopilotDiffViewer } from "./copilot-diff-viewer";
import { ExportPdfModal } from "./export-pdf-modal";
import { SaveStatusIndicator } from "./save-status-indicator";
import { SceneInspector } from "./scene-inspector";
import { ScreenplayCanvas } from "./screenplay-canvas";
import { VersionHistoryDrawer } from "./version-history-drawer";

const RIGHT_PANEL_MIN_WIDTH = 280;
const RIGHT_PANEL_MAX_WIDTH = 720;
const RIGHT_PANEL_DEFAULT_WIDTH = 340;
const RIGHT_PANEL_WIDTH_STORAGE_KEY = "scriptoria-right-panel-width";

function clampRightPanelWidth(value: number): number {
  return Math.min(RIGHT_PANEL_MAX_WIDTH, Math.max(RIGHT_PANEL_MIN_WIDTH, value));
}

export interface ScreenplayWorkspaceProps {
  projectId: string;
}

export function ScreenplayWorkspace({ projectId }: ScreenplayWorkspaceProps) {
  const queryClient = useQueryClient();
  const { aiConfigured } = useAiStatus();
  const focusMode = useEditorStore((state) => state.focusMode);
  const toggleFocusMode = useEditorStore((state) => state.toggleFocusMode);
  const rightPanelOpen = useEditorStore((state) => state.rightPanelOpen);
  const rightPanelTab = useEditorStore((state) => state.rightPanelTab);
  const toggleRightPanel = useEditorStore((state) => state.toggleRightPanel);
  const setRightPanelOpen = useEditorStore((state) => state.setRightPanelOpen);
  const setRightPanelTab = useEditorStore((state) => state.setRightPanelTab);
  const copilotOpen = aiConfigured && rightPanelOpen && rightPanelTab === "copilot";
  const toggleCopilot = React.useCallback(() => {
    if (!aiConfigured) return;
    if (rightPanelOpen && rightPanelTab === "copilot") {
      setRightPanelOpen(false);
    } else {
      setRightPanelTab("copilot");
    }
  }, [aiConfigured, rightPanelOpen, rightPanelTab, setRightPanelOpen, setRightPanelTab]);

  const openTabs = useWorkspaceStore((s) => s.openTabs);
  const activeTabId = useWorkspaceStore((s) => s.activeTabId);
  const favorites = useWorkspaceStore((s) => s.favorites);
  const commandPaletteOpen = useWorkspaceStore((s) => s.commandPaletteOpen);
  const globalSearchOpen = useWorkspaceStore((s) => s.globalSearchOpen);
  const ideaInboxOpen = useWorkspaceStore((s) => s.ideaInboxOpen);
  const zenMode = useWorkspaceStore((s) => s.zenMode);

  const openTab = useWorkspaceStore((s) => s.openTab);
  const closeTab = useWorkspaceStore((s) => s.closeTab);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);
  const toggleFavorite = useWorkspaceStore((s) => s.toggleFavorite);
  const recordRecent = useWorkspaceStore((s) => s.recordRecent);
  const setCommandPaletteOpen = useWorkspaceStore(
    (s) => s.setCommandPaletteOpen,
  );
  const setGlobalSearchOpen = useWorkspaceStore((s) => s.setGlobalSearchOpen);
  const setIdeaInboxOpen = useWorkspaceStore((s) => s.setIdeaInboxOpen);
  const toggleZenMode = useWorkspaceStore((s) => s.toggleZenMode);

  const [activeSceneId, setActiveSceneId] = React.useState<string | null>(null);
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>("saved");
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [mobileStructureOpen, setMobileStructureOpen] = React.useState(false);
  const [rightPanelWidth, setRightPanelWidth] = React.useState<number>(
    RIGHT_PANEL_DEFAULT_WIDTH,
  );
  const [isResizingRightPanel, setIsResizingRightPanel] = React.useState(false);

  const pendingProposal = useCopilotStore((s) => s.pendingProposal);
  const setPendingProposal = useCopilotStore((s) => s.setPendingProposal);
  const setActiveReviewIndex = useCopilotStore((s) => s.setActiveReviewIndex);
  const removePendingAction = useCopilotStore((s) => s.removePendingAction);
  const setProposalStatus = useCopilotStore((s) => s.setProposalStatus);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RIGHT_PANEL_WIDTH_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed)) {
          setRightPanelWidth(clampRightPanelWidth(parsed));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistRightPanelWidth = React.useCallback((nextWidth: number) => {
    const clamped = clampRightPanelWidth(nextWidth);
    setRightPanelWidth(clamped);
    try {
      window.localStorage.setItem(RIGHT_PANEL_WIDTH_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleRightPanelResizeStart = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = rightPanelWidth;
      setIsResizingRightPanel(true);

      let latestWidth = startWidth;

      const onMouseMove = (moveEvent: MouseEvent) => {
        const delta = startX - moveEvent.clientX;
        latestWidth = clampRightPanelWidth(startWidth + delta);
        setRightPanelWidth(latestWidth);
      };

      const onMouseUp = () => {
        setIsResizingRightPanel(false);
        persistRightPanelWidth(latestWidth);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [rightPanelWidth, persistRightPanelWidth],
  );
  // Bumped when content is replaced externally (AI accept, version restore)
  // to remount the editor with the new document.
  const [editorRevision, setEditorRevision] = React.useState(0);
  const [sceneVersionsMap, setSceneVersionsMap] = React.useState<
    Record<string, number>
  >({});

  // Load or auto-create the project's primary script
  const { data: script, isLoading, error } = useQuery({
    queryKey: ["project-script-tree", projectId],
    retry: 1,
    queryFn: async (): Promise<ScriptTree> => {
      const listRes = await fetch(`/api/projects/${projectId}/scripts`);
      if (!listRes.ok) {
        const body = (await listRes.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to load project scripts");
      }
      const { scripts: existing } = (await listRes.json()) as {
        scripts: Script[];
      };

      if (existing.length === 0) {
        const createRes = await fetch(`/api/projects/${projectId}/scripts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Untitled Screenplay" }),
        });
        if (!createRes.ok) {
          const body = (await createRes.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(body?.error || "Failed to initialize script");
        }
        const { script: created } = (await createRes.json()) as {
          script: ScriptTree;
        };
        return created;
      }

      const firstScriptId = existing[0]!.id;
      const treeRes = await fetch(`/api/scripts/${firstScriptId}`);
      if (!treeRes.ok) {
        const body = (await treeRes.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Failed to load script tree");
      }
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

  const breadcrumb = (() => {
    if (!script) return { scriptTitle: "Screenplay" };
    if (!activeScene) return { scriptTitle: script.title };
    for (const act of script.acts) {
      for (const seq of act.sequences) {
        if (seq.scenes.some((s) => s.id === activeScene.id)) {
          return {
            scriptTitle: script.title,
            actTitle: act.title,
            sequenceTitle: seq.title,
            sceneHeading: activeScene.heading,
          };
        }
      }
    }
    return { scriptTitle: script.title, sceneHeading: activeScene.heading };
  })();

  const selectScene = React.useCallback(
    (scene: Scene) => {
      setActiveSceneId(scene.id);
      openTab({
        id: scene.id,
        kind: "scene",
        title: scene.heading,
        sceneId: scene.id,
      });
      recordRecent({
        id: scene.id,
        kind: "scene",
        title: scene.heading,
        sceneId: scene.id,
      });
    },
    [openTab, recordRecent],
  );

  // Ensure initial scene has an open tab
  React.useEffect(() => {
    if (activeScene && openTabs.length === 0) {
      openTab({
        id: activeScene.id,
        kind: "scene",
        title: activeScene.heading,
        sceneId: activeScene.id,
      });
    }
  }, [activeScene, openTabs.length, openTab]);

  // Global IDE keyboard shortcuts: Ctrl+K, Ctrl+Shift+K, Ctrl+Shift+I, Ctrl+Shift+F
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && !e.shiftKey && key === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (mod && e.shiftKey && key === "k") {
        e.preventDefault();
        setGlobalSearchOpen(!globalSearchOpen);
      } else if (mod && e.shiftKey && key === "i") {
        e.preventDefault();
        setIdeaInboxOpen(!ideaInboxOpen);
      } else if (mod && e.shiftKey && key === "f") {
        e.preventDefault();
        toggleFocusMode();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    commandPaletteOpen,
    globalSearchOpen,
    ideaInboxOpen,
    setCommandPaletteOpen,
    setGlobalSearchOpen,
    setIdeaInboxOpen,
    toggleFocusMode,
  ]);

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
                latestBlocks: body.latest
                  .screenplayBlocks as unknown as JSONContent,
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

  // Per-scene debounce timers + pending flush callbacks so switching scenes
  // never cancels another scene's pending save.
  const pendingSavesRef = React.useRef(
    new Map<string, { timer: ReturnType<typeof setTimeout>; flush: () => void }>(),
  );
  // Latest local content per scene, so switching scenes / tree refetches never
  // show stale cached content or reset the editor mid-typing.
  const localDraftsRef = React.useRef<Record<string, JSONContent>>({});

  const flushAllPendingSaves = React.useCallback(() => {
    for (const [, entry] of pendingSavesRef.current) {
      clearTimeout(entry.timer);
      entry.flush();
    }
    pendingSavesRef.current.clear();
  }, []);

  function handleSceneChange(
    content: JSONContent,
    heading: string,
    mentions: ExtractedMentionRef[] = [],
  ) {
    if (!activeScene) return;
    const sceneId = activeScene.id;
    const currentVersion = sceneVersionsMap[sceneId] ?? activeScene.version;

    localDraftsRef.current[sceneId] = content;
    setSaveStatus("unsaved");

    // Mirror immediately to IndexedDB offline buffer
    void saveOfflineSceneDraft({
      sceneId,
      baseVersion: currentVersion,
      heading,
      screenplayBlocks: content,
      savedAt: new Date().toISOString(),
      synced: false,
    });

    const flush = () => {
      pendingSavesRef.current.delete(sceneId);
      void saveQueue.enqueue({
        sceneId,
        heading,
        screenplayBlocks: content,
        expectedVersion: currentVersion,
      });

      // Sync structured entity mentions graph index
      void fetch(`/api/scenes/${sceneId}/mentions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mentions }),
      }).catch(() => {});
    };

    const existing = pendingSavesRef.current.get(sceneId);
    if (existing) clearTimeout(existing.timer);
    pendingSavesRef.current.set(sceneId, {
      timer: setTimeout(flush, 600),
      flush,
    });
  }

  // Flush pending saves on unmount and when the tab is hidden; warn before
  // closing the page with unsaved changes.
  React.useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === "hidden") flushAllPendingSaves();
    }
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (pendingSavesRef.current.size > 0) {
        flushAllPendingSaves();
        e.preventDefault();
        e.returnValue = "";
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onBeforeUnload);
      flushAllPendingSaves();
    };
  }, [flushAllPendingSaves]);

  // Check for unsaved offline draft on scene load (only when the scene changes)
  const activeSceneIdForDraft = activeScene?.id ?? null;
  React.useEffect(() => {
    if (!activeSceneIdForDraft) return;
    if (localDraftsRef.current[activeSceneIdForDraft]) return;
    void loadOfflineSceneDraft(activeSceneIdForDraft).then((draft) => {
      if (draft && !draft.synced) {
        setSaveStatus("offline");
      }
    });
  }, [activeSceneIdForDraft]);

  async function handleAddAct() {
    if (!script) return;
    const res = await fetch(`/api/scripts/${script.id}/acts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      void queryClient.invalidateQueries({
        queryKey: ["project-script-tree", projectId],
      });
    }
  }

  async function handleAddSequence(actId: string) {
    if (!script) return;
    const res = await fetch(`/api/scripts/${script.id}/sequences`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actId }),
    });
    if (res.ok) {
      void queryClient.invalidateQueries({
        queryKey: ["project-script-tree", projectId],
      });
    }
  }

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
      selectScene(scene);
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

  const hideChrome = focusMode || zenMode;

  return (
    <div className="-mx-3 -my-4 flex h-[calc(100vh-3rem)] flex-col sm:-mx-6 sm:-my-8">
      <StudioHeaderPortal>
        <div className="flex min-w-0 items-center gap-2 border-l border-border-subtle pl-2 sm:gap-2.5 sm:pl-3">
          {!hideChrome ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileStructureOpen((v) => !v)}
              title="Toggle Structure"
              aria-label="Toggle Structure"
              className="h-8 w-8 md:hidden"
            >
              <ListTree className="h-4 w-4" />
            </Button>
          ) : null}
          <span className="truncate font-serif text-sm text-ink-primary">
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

        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCommandPaletteOpen(true)}
            title="Command Palette (Ctrl+K)"
            className="h-8 px-2"
          >
            <Command className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Ctrl+K</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setGlobalSearchOpen(true)}
            title="Global Search (Ctrl+Shift+K)"
            aria-label="Global Search"
            className="h-8 w-8"
          >
            <Search className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIdeaInboxOpen(true)}
            title="Quick Notes & Idea Inbox (Ctrl+Shift+I)"
            aria-label="Idea Inbox"
            className="h-8 w-8"
          >
            <Lightbulb className="h-3.5 w-3.5" />
          </Button>
          {aiConfigured ? (
            <Button
              variant={copilotOpen ? "primary" : "ghost"}
              size="sm"
              onClick={toggleCopilot}
              disabled={!activeScene}
              className="h-8 px-2.5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Copilot</span>
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHistoryOpen(true)}
            disabled={!activeScene}
            className="h-8 px-2"
            title="Version History"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">History</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExportOpen(true)}
            className="h-8 px-2.5"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Export</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleRightPanel}
            title={
              rightPanelOpen
                ? "Hide Right Panel (View & Links / AI Copilot)"
                : "Show Right Panel (View & Links / AI Copilot)"
            }
            aria-label="Toggle Right Panel"
            className="h-8 w-8 lg:hidden"
          >
            <PanelRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleFocusMode}
            title="Toggle Focus Mode (Ctrl+Shift+F)"
            aria-label="Toggle Focus Mode"
            className="h-8 w-8"
          >
            {hideChrome ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </StudioHeaderPortal>

      {!hideChrome ? (
        <WorkspaceTabsBar
          tabs={openTabs}
          activeTabId={activeTabId}
          favorites={favorites}
          breadcrumb={breadcrumb}
          onSelectTab={(tabId) => {
            setActiveTab(tabId);
            const target = allScenes.find((s) => s.id === tabId);
            if (target) setActiveSceneId(target.id);
          }}
          onCloseTab={(tabId) => {
            closeTab(tabId);
          }}
          onToggleFavorite={toggleFavorite}
        />
      ) : null}

      <div className="relative flex flex-1 overflow-hidden">
        {!hideChrome && mobileStructureOpen ? (
          <div
            onClick={() => setMobileStructureOpen(false)}
            className="fixed inset-0 z-30 bg-black/40 md:hidden"
            aria-hidden="true"
          />
        ) : null}

        {!hideChrome ? (
          <div
            className={
              mobileStructureOpen
                ? "fixed bottom-0 left-0 top-12 z-40 flex md:static md:z-auto"
                : "hidden md:flex"
            }
          >
            <ActSequenceTree
              script={script}
              activeSceneId={activeScene?.id ?? null}
              onSelectScene={(scene) => {
                selectScene(scene);
                setMobileStructureOpen(false);
              }}
              onAddAct={handleAddAct}
              onAddSequence={handleAddSequence}
              onAddScene={handleAddScene}
              onReorderScenes={handleReorderScenes}
            />
          </div>
        ) : null}

        {pendingProposal && pendingProposal.activeActionIndex !== null ? (
          <CopilotDiffViewer
            script={script ?? null}
            actions={pendingProposal.actions}
            activeIndex={pendingProposal.activeActionIndex}
            status={pendingProposal.status}
            errorText={pendingProposal.error}
            onSelectIndex={(idx) => setActiveReviewIndex(idx)}
            onCloseView={() => setActiveReviewIndex(null)}
            onRejectSingle={(idx) => removePendingAction(idx)}
            onRejectAll={() => setPendingProposal(null)}
            onApproveSingle={async (idx) => {
              if (!script) return;
              const targetAction = pendingProposal.actions[idx];
              if (!targetAction) return;
              setProposalStatus("applying", null);
              try {
                const res = await fetch("/api/ai/copilot/apply", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    projectId,
                    scriptId: script.id,
                    actions: [targetAction],
                  }),
                });
                const data = (await res.json().catch(() => ({}))) as {
                  error?: string;
                  modifiedSceneIds?: string[];
                  createdSceneIds?: string[];
                  deletedSceneIds?: string[];
                  updatedStoryBible?: {
                    characters?: boolean;
                    locations?: boolean;
                    timeline?: boolean;
                  };
                };
                if (!res.ok) {
                  setProposalStatus(
                    "pending",
                    data.error || `Failed to apply (${res.status})`,
                  );
                  return;
                }
                for (const id of [
                  ...(data.modifiedSceneIds ?? []),
                  ...(data.deletedSceneIds ?? []),
                ]) {
                  delete localDraftsRef.current[id];
                }
                await queryClient.invalidateQueries({
                  queryKey: ["project-script-tree", projectId],
                });
                if (data.updatedStoryBible?.characters) {
                  void queryClient.invalidateQueries({
                    queryKey: ["characters", projectId],
                  });
                }
                if (data.updatedStoryBible?.locations) {
                  void queryClient.invalidateQueries({
                    queryKey: ["locations", projectId],
                  });
                }
                if (data.updatedStoryBible?.timeline) {
                  void queryClient.invalidateQueries({
                    queryKey: ["timeline", projectId],
                  });
                }
                void queryClient.invalidateQueries({
                  queryKey: ["project-boards", projectId],
                });
                setEditorRevision((r) => r + 1);
                setProposalStatus("pending", null);
                removePendingAction(idx);
              } catch (err) {
                setProposalStatus(
                  "pending",
                  err instanceof Error ? err.message : "Failed to apply change",
                );
              }
            }}
            onApproveAll={async () => {
              if (!script) return;
              setProposalStatus("applying", null);
              try {
                const res = await fetch("/api/ai/copilot/apply", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    projectId,
                    scriptId: script.id,
                    actions: pendingProposal.actions,
                  }),
                });
                const data = (await res.json().catch(() => ({}))) as {
                  error?: string;
                  modifiedSceneIds?: string[];
                  createdSceneIds?: string[];
                  deletedSceneIds?: string[];
                  updatedStoryBible?: {
                    characters?: boolean;
                    locations?: boolean;
                    timeline?: boolean;
                  };
                };
                if (!res.ok) {
                  setProposalStatus(
                    "pending",
                    data.error || `Failed to apply (${res.status})`,
                  );
                  return;
                }
                for (const id of [
                  ...(data.modifiedSceneIds ?? []),
                  ...(data.deletedSceneIds ?? []),
                ]) {
                  delete localDraftsRef.current[id];
                }
                await queryClient.invalidateQueries({
                  queryKey: ["project-script-tree", projectId],
                });
                if (data.updatedStoryBible?.characters) {
                  void queryClient.invalidateQueries({
                    queryKey: ["characters", projectId],
                  });
                }
                if (data.updatedStoryBible?.locations) {
                  void queryClient.invalidateQueries({
                    queryKey: ["locations", projectId],
                  });
                }
                if (data.updatedStoryBible?.timeline) {
                  void queryClient.invalidateQueries({
                    queryKey: ["timeline", projectId],
                  });
                }
                void queryClient.invalidateQueries({
                  queryKey: ["project-boards", projectId],
                });
                if (
                  (data.createdSceneIds?.length ?? 0) > 0 &&
                  (data.modifiedSceneIds?.length ?? 0) === 0
                ) {
                  setActiveSceneId(data.createdSceneIds![0]!);
                } else if (
                  activeScene &&
                  data.deletedSceneIds?.includes(activeScene.id)
                ) {
                  setActiveSceneId(null);
                }
                setEditorRevision((r) => r + 1);
                setPendingProposal(null);
              } catch (err) {
                setProposalStatus(
                  "pending",
                  err instanceof Error ? err.message : "Failed to apply changes",
                );
              }
            }}
          />
        ) : activeScene ? (
          <div className="flex flex-1 overflow-hidden">
            <ScreenplayCanvas
              key={`${activeScene.id}:${editorRevision}`}
              projectId={projectId}
              sceneId={activeScene.id}
              initialContent={
                localDraftsRef.current[activeScene.id] ??
                (activeScene.screenplayBlocks as unknown as JSONContent)
              }
              onChange={handleSceneChange}
              onOpenCopilot={() => {
                if (!copilotOpen) toggleCopilot();
              }}
              onJumpToScene={(sceneId) => {
                const target = allScenes.find((s) => s.id === sceneId);
                if (target) selectScene(target);
              }}
            />
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8">
            <EmptyState
              title="No scenes yet"
              description="Add a scene from the Act/Sequence tree to start writing."
            />
          </div>
        )}

        {!hideChrome && rightPanelOpen ? (
          <aside
            style={{ width: `${rightPanelWidth}px` }}
            className="relative flex max-w-[90vw] shrink-0 flex-col border-l border-border-subtle bg-surface"
          >
            {/* Drag handle slider to resize right panel width */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize right panel"
              aria-valuemin={RIGHT_PANEL_MIN_WIDTH}
              aria-valuemax={RIGHT_PANEL_MAX_WIDTH}
              aria-valuenow={rightPanelWidth}
              title="Drag to resize panel (double-click to reset)"
              onMouseDown={handleRightPanelResizeStart}
              onDoubleClick={() => persistRightPanelWidth(RIGHT_PANEL_DEFAULT_WIDTH)}
              className={`group absolute inset-y-0 -left-1 z-20 flex w-2.5 cursor-col-resize select-none items-center justify-center transition-colors ${
                isResizingRightPanel ? "bg-accent-primary/20" : "hover:bg-accent-primary/15"
              }`}
            >
              <div
                className={`h-full w-0.5 transition-colors ${
                  isResizingRightPanel
                    ? "bg-accent-primary"
                    : "bg-transparent group-hover:bg-accent-primary/60"
                }`}
              />
            </div>
            {/* Switcher between Editor View & Links and AI Copilot (AI tab hidden until configured) */}
            <div className="flex items-center justify-between gap-1 border-b border-border-subtle bg-elevated px-2 py-1.5">
              {aiConfigured ? (
                <div className="grid flex-1 grid-cols-2 gap-1 rounded-md bg-surface p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("inspector")}
                    className={
                      rightPanelTab === "inspector"
                        ? "flex items-center justify-center gap-1.5 rounded-xs bg-elevated px-2 py-1 font-medium text-ink-primary shadow-2xs cursor-pointer"
                        : "flex items-center justify-center gap-1.5 rounded-xs px-2 py-1 text-ink-secondary hover:text-ink-primary cursor-pointer"
                    }
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span className="truncate">View &amp; Links</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("copilot")}
                    className={
                      rightPanelTab === "copilot"
                        ? "flex items-center justify-center gap-1.5 rounded-xs bg-elevated px-2 py-1 font-medium text-ink-primary shadow-2xs cursor-pointer"
                        : "flex items-center justify-center gap-1.5 rounded-xs px-2 py-1 text-ink-secondary hover:text-ink-primary cursor-pointer"
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span className="truncate">AI Copilot</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-1.5 text-xs font-medium text-ink-primary">
                  <Eye className="h-3.5 w-3.5 text-ink-muted" />
                  <span>View &amp; Links</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setRightPanelOpen(false)}
                title="Hide right panel"
                aria-label="Hide right panel"
                className="rounded-xs p-1 text-ink-muted hover:bg-surface hover:text-ink-primary cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {aiConfigured && rightPanelTab === "copilot" ? (
              <AICopilotPanel
                projectId={projectId}
                script={script ?? null}
                sceneId={activeScene?.id ?? null}
                sceneHeading={activeScene?.heading ?? "Untitled"}
                onActionsApplied={async ({
                  modifiedSceneIds,
                  createdSceneIds,
                  deletedSceneIds,
                }) => {
                  for (const id of [...modifiedSceneIds, ...deletedSceneIds]) {
                    delete localDraftsRef.current[id];
                  }
                  await queryClient.invalidateQueries({
                    queryKey: ["project-script-tree", projectId],
                  });
                  if (createdSceneIds.length > 0 && modifiedSceneIds.length === 0) {
                    setActiveSceneId(createdSceneIds[0]!);
                  } else if (
                    activeScene &&
                    deletedSceneIds.includes(activeScene.id)
                  ) {
                    setActiveSceneId(null);
                  }
                  setEditorRevision((r) => r + 1);
                }}
                onAcceptReplace={async (text) => {
                  if (!activeScene) return;
                  await fetch(`/api/scenes/${activeScene.id}/versions`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ reason: "pre_ai_replace" }),
                  });
                  const lines = text
                    .split("\n")
                    .filter((l) => l.trim().length > 0);
                  const nextDoc: JSONContent = {
                    type: "doc",
                    content: lines.map((line) => ({
                      type: "action",
                      content: [{ type: "text", text: line }],
                    })),
                  };
                  handleSceneChange(nextDoc, activeScene.heading);
                  setEditorRevision((r) => r + 1);
                }}
                onInsertAppend={(text) => {
                  if (!activeScene) return;
                  const existing =
                    (
                      localDraftsRef.current[activeScene.id] ??
                      (activeScene.screenplayBlocks as unknown as JSONContent)
                    )?.content ?? [];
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
                  setEditorRevision((r) => r + 1);
                }}
              />
            ) : (
              <SceneInspector
                projectId={projectId}
                sceneId={activeScene?.id ?? null}
              />
            )}
          </aside>
        ) : null}
      </div>

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        projectId={projectId}
        scenes={allScenes}
        onSelectScene={selectScene}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        onOpenIdeaInbox={() => setIdeaInboxOpen(true)}
        onToggleZenMode={toggleZenMode}
        onToggleCopilot={toggleCopilot}
        aiConfigured={aiConfigured}
      />

      <GlobalSearchModal
        open={globalSearchOpen}
        onOpenChange={setGlobalSearchOpen}
        projectId={projectId}
        onSelectScene={(sceneId) => {
          const target = allScenes.find((s) => s.id === sceneId);
          if (target) selectScene(target);
        }}
      />

      <IdeaInboxDrawer
        projectId={projectId}
        open={ideaInboxOpen}
        onOpenChange={setIdeaInboxOpen}
      />

      <VersionHistoryDrawer
        sceneId={activeScene?.id ?? null}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        onRestored={(restoredScene) => {
          const pending = pendingSavesRef.current.get(restoredScene.id);
          if (pending) {
            clearTimeout(pending.timer);
            pendingSavesRef.current.delete(restoredScene.id);
          }
          localDraftsRef.current[restoredScene.id] =
            restoredScene.screenplayBlocks as unknown as JSONContent;
          setSceneVersionsMap((prev) => ({
            ...prev,
            [restoredScene.id]: restoredScene.version,
          }));
          setSaveStatus("saved");
          setEditorRevision((r) => r + 1);
          void queryClient.invalidateQueries({
            queryKey: ["project-script-tree", projectId],
          });
        }}
      />

      <ExportPdfModal
        projectId={projectId}
        scriptId={script.id}
        scriptTitle={script.title}
        open={exportOpen}
        onOpenChange={setExportOpen}
      />
    </div>
  );
}
