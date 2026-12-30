"use client";

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type {
  AvatarDisplayMode,
  EditorVisibilityOptions,
  SaveStatus,
  SceneItem,
  ScreenplayElementType,
  StudioTheme,
} from "@/lib/screenplay/types";

export const DEFAULT_SHORTCUTS: Record<string, string> = {
  commandPalette: "Ctrl+K",
  quickJump: "Ctrl+P",
  reorderUp: "Alt+Up",
  reorderDown: "Alt+Down",
  insertNote: "Ctrl+/",
  pushCommit: "Ctrl+Shift+P",
  toggleZenMode: "Ctrl+Shift+Z",
};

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
  avatarDisplayMode: AvatarDisplayMode;
  focusMode: boolean;
  typewriterMode: boolean;
  zenMode: boolean;
  dailyWordGoal: number;
  shortcuts: Record<string, string>;
  leftSidebarOpen: boolean;
  rightPanelOpen: boolean;
  shortcutsOpen: boolean;
  visibility: EditorVisibilityOptions;

  setMetadata: (meta: Partial<{ title: string; author: string; logline: string }>) => void;
  setActiveElement: (el: ScreenplayElementType) => void;
  setDocumentMetrics: (scenes: SceneItem[], wordCount: number) => void;
  setSaveState: (status: SaveStatus, version?: number, savedAt?: string) => void;
  setTheme: (theme: StudioTheme) => void;
  toggleTheme: () => void;
  setAvatarDisplayMode: (mode: AvatarDisplayMode) => void;
  toggleFocusMode: () => void;
  toggleTypewriterMode: () => void;
  toggleZenMode: () => void;
  setDailyWordGoal: (goal: number) => void;
  setShortcut: (action: string, binding: string) => void;
  toggleLeftSidebar: () => void;
  toggleRightPanel: () => void;
  setShortcutsOpen: (open: boolean) => void;
  toggleVisibility: (key: keyof EditorVisibilityOptions) => void;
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
      avatarDisplayMode: "inline",
      focusMode: false,
      typewriterMode: false,
      zenMode: false,
      dailyWordGoal: 1000,
      shortcuts: { ...DEFAULT_SHORTCUTS },
      leftSidebarOpen: true,
      rightPanelOpen: true,
      shortcutsOpen: false,
      visibility: {
        showNotes: true,
        showHeadings: true,
        showShots: true,
        showTransitions: true,
        showParentheticals: true,
      },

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

      setTheme: (theme) =>
        set((state) => {
          state.theme = theme;
        }),

      toggleTheme: () =>
        set((state) => {
          const order: StudioTheme[] = ["paper", "darkroom", "sepia", "high-contrast"];
          const nextIdx = (order.indexOf(state.theme) + 1) % order.length;
          state.theme = order[nextIdx] ?? "paper";
        }),

      setAvatarDisplayMode: (mode) =>
        set((state) => {
          state.avatarDisplayMode = mode;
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

      toggleTypewriterMode: () =>
        set((state) => {
          state.typewriterMode = !state.typewriterMode;
        }),

      toggleZenMode: () =>
        set((state) => {
          state.zenMode = !state.zenMode;
          if (state.zenMode) {
            state.leftSidebarOpen = false;
            state.rightPanelOpen = false;
          }
        }),

      setDailyWordGoal: (goal) =>
        set((state) => {
          state.dailyWordGoal = Math.max(100, goal);
        }),

      setShortcut: (action, binding) =>
        set((state) => {
          state.shortcuts[action] = binding;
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

      toggleVisibility: (key) =>
        set((state) => {
          state.visibility[key] = !state.visibility[key];
        }),
    })),
    { name: "scriptoria-editor-store" },
  ),
);
