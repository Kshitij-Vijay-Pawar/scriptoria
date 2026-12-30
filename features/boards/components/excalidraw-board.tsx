"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import "@excalidraw/excalidraw/index.css";
import type { PendingExcalidrawSkeletonBatch } from "@/lib/boards/ai-board-layout";
import { useEditorStore } from "@/stores/use-editor-store";

const Excalidraw = dynamic(
  async () => (await import("@excalidraw/excalidraw")).Excalidraw,
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-1 items-center justify-center text-sm text-ink-muted">
        Loading whiteboard...
      </div>
    ),
  },
);

export interface ExcalidrawBoardState {
  elements?: readonly Record<string, unknown>[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
  engine?: "excalidraw";
  pendingSkeletonBatch?: PendingExcalidrawSkeletonBatch | null;
}

export interface ExcalidrawBoardProps {
  initialState: ExcalidrawBoardState;
  onSave: (next: ExcalidrawBoardState) => void;
}

interface ExcalidrawLikeAPI {
  getSceneElements: () => readonly Record<string, unknown>[];
  getAppState: () => Record<string, unknown>;
  getFiles: () => Record<string, unknown>;
  updateScene: (scene: { elements: readonly unknown[] }) => void;
  scrollToContent: (
    target?: unknown,
    opts?: { fitToContent?: boolean; animate?: boolean },
  ) => void;
}

// Only persist stable, user-meaningful appState (never transient UI state).
const PERSISTED_APP_STATE_KEYS = [
  "viewBackgroundColor",
  "currentItemFontFamily",
  "currentItemFontSize",
  "currentItemStrokeColor",
  "currentItemBackgroundColor",
  "gridSize",
  "zoom",
  "scrollX",
  "scrollY",
] as const;

export function ExcalidrawBoard({ initialState, onSave }: ExcalidrawBoardProps) {
  const theme = useEditorStore((s) => s.theme);
  const isDark = theme === "darkroom";
  const [api, setApi] = React.useState<ExcalidrawLikeAPI | null>(null);
  const processedBatchRef = React.useRef<string | null>(null);
  const hasHydratedRef = React.useRef(false);

  const initialData = React.useMemo(() => {
    const saved = initialState.appState ?? {};
    const appState: Record<string, unknown> = {};
    for (const key of PERSISTED_APP_STATE_KEYS) {
      if (saved[key] !== undefined) appState[key] = saved[key];
    }
    appState.currentItemArrowType = saved.currentItemArrowType ?? "elbow";
    // If there is an unprocessed pendingSkeletonBatch, wait for convertToExcalidrawElements
    // so native Excalidraw elements are generated cleanly instead of raw unmeasured elements.
    const startingElements = initialState.pendingSkeletonBatch
      ? (initialState.pendingSkeletonBatch.mode === "replace"
          ? []
          : (initialState.elements ?? []))
      : (initialState.elements ?? []);

    return {
      elements: startingElements as never,
      appState: appState as never,
      files: (initialState.files ?? {}) as never,
      scrollToContent: true,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      hasHydratedRef.current = true;
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  // Convert and apply any pending AI skeleton batch via Excalidraw's native converter
  React.useEffect(() => {
    const batch = initialState.pendingSkeletonBatch;
    if (!api || !batch || !Array.isArray(batch.skeletons) || batch.skeletons.length === 0) {
      return;
    }
    if (processedBatchRef.current === batch.id) {
      return;
    }
    processedBatchRef.current = batch.id;

    let cancelled = false;
    void (async () => {
      try {
        const mod = await import("@excalidraw/excalidraw");
        if (cancelled) return;
        const converted = mod.convertToExcalidrawElements(
          batch.skeletons as never,
          { regenerateIds: false },
        ) as unknown as Record<string, unknown>[];

        const currentElements = api
          .getSceneElements()
          .filter((el) => !el.isDeleted);

        // Filter out any fallback elements from the same batchId before merging
        const baseElements =
          batch.mode === "replace"
            ? []
            : currentElements.filter(
                (el) =>
                  typeof el.id !== "string" || !el.id.startsWith(`${batch.id}-`),
              );

        const merged = [...baseElements, ...converted];
        api.updateScene({ elements: merged });

        setTimeout(() => {
          if (!cancelled) {
            try {
              api.scrollToContent(converted, {
                fitToContent: true,
                animate: true,
              });
            } catch {
              // ignore viewport scroll error
            }
          }
        }, 80);

        const state = api.getAppState();
        const persisted: Record<string, unknown> = {};
        for (const key of PERSISTED_APP_STATE_KEYS) {
          if (state[key] !== undefined) persisted[key] = state[key];
        }

        hasHydratedRef.current = true;
        onSave({
          engine: "excalidraw",
          elements: merged,
          appState: persisted,
          files: api.getFiles(),
          pendingSkeletonBatch: null,
        });
      } catch {
        // Fallback to initialState.elements if dynamic import fails
        if (!cancelled && Array.isArray(initialState.elements)) {
          api.updateScene({ elements: initialState.elements });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [api, initialState.pendingSkeletonBatch, initialState.elements, onSave]);

  return (
    <div className="excalidraw-host relative flex-1 overflow-hidden">
      <Excalidraw
        excalidrawAPI={(instance) =>
          setApi(instance as unknown as ExcalidrawLikeAPI)
        }
        initialData={initialData}
        theme={isDark ? "dark" : "light"}
        UIOptions={{
          canvasActions: {
            saveToActiveFile: false,
            loadScene: false,
          },
        }}
        onChange={(elements, appState, files) => {
          // Do not overwrite DB on initial mount before hydration or pending AI batch completes
          if (!hasHydratedRef.current) return;
          if (
            initialState.pendingSkeletonBatch &&
            processedBatchRef.current !== initialState.pendingSkeletonBatch.id
          ) {
            return;
          }

          const persisted: Record<string, unknown> = {};
          const state = appState as unknown as Record<string, unknown>;
          for (const key of PERSISTED_APP_STATE_KEYS) {
            if (state[key] !== undefined) persisted[key] = state[key];
          }
          onSave({
            engine: "excalidraw",
            elements: elements.filter(
              (el) => !(el as { isDeleted?: boolean }).isDeleted,
            ) as unknown as Record<string, unknown>[],
            appState: persisted,
            files: files as unknown as Record<string, unknown>,
            pendingSkeletonBatch: null,
          });
        }}
      />
    </div>
  );
}
