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

export type LeftSidebarMode = "expanded" | "icons" | "hidden";
export type RightPanelTab = "inspector" | "copilot";
export type ContinuityRunMode = "manual" | "auto";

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
  leftSidebarMode: LeftSidebarMode;
  rightPanelOpen: boolean;
  rightPanelTab: RightPanelTab;
  continuityRunMode: ContinuityRunMode;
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
  setLeftSidebarMode: (mode: LeftSidebarMode) => void;
  cycleLeftSidebarMode: () => void;
  toggleRightPanel: () => void;
  setRightPanelOpen: (open: boolean) => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  setContinuityRunMode: (mode: ContinuityRunMode) => void;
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
      leftSidebarMode: "expanded",
      rightPanelOpen: true,
      rightPanelTab: "inspector",
      continuityRunMode: "manual",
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
            state.leftSidebarMode = "hidden";
            state.rightPanelOpen = false;
          } else {
            state.leftSidebarOpen = true;
            state.leftSidebarMode = "expanded";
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
          const nextOpen = !state.leftSidebarOpen;
          state.leftSidebarOpen = nextOpen;
          state.leftSidebarMode = nextOpen ? "expanded" : "hidden";
        }),

      setLeftSidebarMode: (mode) =>
        set((state) => {
          state.leftSidebarMode = mode;
          state.leftSidebarOpen = mode !== "hidden";
        }),

      cycleLeftSidebarMode: () =>
        set((state) => {
          const order: LeftSidebarMode[] = ["expanded", "icons", "hidden"];
          const next =
            order[(order.indexOf(state.leftSidebarMode) + 1) % order.length] ??
            "expanded";
          state.leftSidebarMode = next;
          state.leftSidebarOpen = next !== "hidden";
        }),

      toggleRightPanel: () =>
        set((state) => {
          state.rightPanelOpen = !state.rightPanelOpen;
        }),

      setRightPanelOpen: (open) =>
        set((state) => {
          state.rightPanelOpen = open;
        }),

      setRightPanelTab: (tab) =>
        set((state) => {
          state.rightPanelTab = tab;
          state.rightPanelOpen = true;
        }),

      setContinuityRunMode: (mode) =>
        set((state) => {
          state.continuityRunMode = mode;
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem("scriptoria-continuity-mode", mode);
            } catch {
              // ignore storage errors
            }
          }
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
