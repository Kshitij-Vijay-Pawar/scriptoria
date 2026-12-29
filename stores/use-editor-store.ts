"use client";

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type {
  SaveStatus,
  SceneItem,
  ScreenplayElementType,
  StudioTheme,
} from "@/lib/screenplay/types";

interface EditorState {
  scriptId: string;
  title: string;
  author: string;
  logline: string;
  version: number;
  activeElement: ScreenplayElementType;
  scenes: SceneItem[];
  wordCount: number;
  pageEstimate: number;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  theme: StudioTheme;
  focusMode: boolean;
  leftSidebarOpen: boolean;
  rightPanelOpen: boolean;
  shortcutsOpen: boolean;

  setMetadata: (meta: Partial<{ title: string; author: string; logline: string }>) => void;
  setActiveElement: (el: ScreenplayElementType) => void;
  setDocumentMetrics: (scenes: SceneItem[], wordCount: number) => void;
  setSaveState: (status: SaveStatus, version?: number, savedAt?: string) => void;
  toggleTheme: () => void;
  toggleFocusMode: () => void;
  toggleLeftSidebar: () => void;
  toggleRightPanel: () => void;
  setShortcutsOpen: (open: boolean) => void;
}

export const useEditorStore = create<EditorState>()(
  devtools(
    immer((set) => ({
      scriptId: "default-short-film",
      title: "THE LAST PROJECTIONIST",
      author: "Written by You",
      logline: "On the final night before a historic cinema is demolished, an aging projectionist screens one last reel for an unexpected audience of one.",
      version: 1,
      activeElement: "sceneHeading",
      scenes: [],
      wordCount: 0,
      pageEstimate: 1,
      saveStatus: "saved",
      lastSavedAt: null,
      theme: "paper",
      focusMode: false,
      leftSidebarOpen: true,
      rightPanelOpen: true,
      shortcutsOpen: false,

      setMetadata: (meta) =>
        set((state) => {
          if (meta.title !== undefined) state.title = meta.title;
          if (meta.author !== undefined) state.author = meta.author;
          if (meta.logline !== undefined) state.logline = meta.logline;
          state.saveStatus = "unsaved";
        }),

      setActiveElement: (el) =>
        set((state) => {
          state.activeElement = el;
        }),

      setDocumentMetrics: (scenes, wordCount) =>
        set((state) => {
          state.scenes = scenes;
          state.wordCount = wordCount;
          state.pageEstimate = Math.max(1, Math.ceil(wordCount / 180));
        }),

      setSaveState: (status, version, savedAt) =>
        set((state) => {
          state.saveStatus = status;
          if (version !== undefined) state.version = version;
          if (savedAt !== undefined) state.lastSavedAt = savedAt;
        }),

      toggleTheme: () =>
        set((state) => {
          state.theme = state.theme === "paper" ? "darkroom" : "paper";
        }),

      toggleFocusMode: () =>
        set((state) => {
          state.focusMode = !state.focusMode;
          if (state.focusMode) {
            state.leftSidebarOpen = false;
            state.rightPanelOpen = false;
          } else {
            state.leftSidebarOpen = true;
            state.rightPanelOpen = true;
          }
        }),

      toggleLeftSidebar: () =>
        set((state) => {
          state.leftSidebarOpen = !state.leftSidebarOpen;
        }),

      toggleRightPanel: () =>
        set((state) => {
          state.rightPanelOpen = !state.rightPanelOpen;
        }),

      setShortcutsOpen: (open) =>
        set((state) => {
          state.shortcutsOpen = open;
        }),
    })),
    { name: "scriptoria-editor-store" },
  ),
);
