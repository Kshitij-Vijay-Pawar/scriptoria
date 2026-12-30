"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import "@excalidraw/excalidraw/index.css";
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
}

export interface ExcalidrawBoardProps {
  initialState: ExcalidrawBoardState;
  onSave: (next: ExcalidrawBoardState) => void;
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

  const initialData = React.useMemo(() => {
    const saved = initialState.appState ?? {};
    const appState: Record<string, unknown> = {};
    for (const key of PERSISTED_APP_STATE_KEYS) {
      if (saved[key] !== undefined) appState[key] = saved[key];
    }
    // Arrows bind to shape centers/edges and route around boxes by default.
    appState.currentItemArrowType = saved.currentItemArrowType ?? "elbow";
    return {
      elements: (initialState.elements ?? []) as never,
      appState: appState as never,
      files: (initialState.files ?? {}) as never,
      scrollToContent: true,
    };
    // Only compute once per mounted board (key={board.id} remounts on change).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="excalidraw-host relative flex-1 overflow-hidden">
      <Excalidraw
        initialData={initialData}
        theme={isDark ? "dark" : "light"}
        UIOptions={{
          canvasActions: {
            saveToActiveFile: false,
            loadScene: false,
          },
        }}
        onChange={(elements, appState, files) => {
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
          });
        }}
      />
    </div>
  );
}
