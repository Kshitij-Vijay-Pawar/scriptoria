"use client";

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

export type WorkspaceTabKind = "scene" | "characters" | "locations" | "timeline" | "memory";

export interface WorkspaceTab {
  id: string;
  kind: WorkspaceTabKind;
  title: string;
  sceneId?: string;
}

export interface RecentWorkspaceItem {
  id: string;
  kind: WorkspaceTabKind;
  title: string;
  sceneId?: string;
  visitedAt: string;
}

interface WorkspaceState {
  openTabs: WorkspaceTab[];
  activeTabId: string | null;
  favorites: string[];
  recentItems: RecentWorkspaceItem[];
  commandPaletteOpen: boolean;
  globalSearchOpen: boolean;
  ideaInboxOpen: boolean;
  zenMode: boolean;

  openTab: (tab: WorkspaceTab) => void;
  closeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  toggleFavorite: (id: string) => void;
  recordRecent: (item: Omit<RecentWorkspaceItem, "visitedAt">) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setGlobalSearchOpen: (open: boolean) => void;
  setIdeaInboxOpen: (open: boolean) => void;
  toggleZenMode: () => void;
  resetWorkspace: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  devtools(
    immer((set) => ({
      openTabs: [],
      activeTabId: null,
      favorites: [],
      recentItems: [],
      commandPaletteOpen: false,
      globalSearchOpen: false,
      ideaInboxOpen: false,
      zenMode: false,

      openTab: (tab) =>
        set((state) => {
          const exists = state.openTabs.some((t) => t.id === tab.id);
          if (!exists) {
            state.openTabs.push(tab);
          } else {
            const idx = state.openTabs.findIndex((t) => t.id === tab.id);
            if (idx >= 0) {
              state.openTabs[idx]!.title = tab.title;
            }
          }
          state.activeTabId = tab.id;
        }),

      closeTab: (tabId) =>
        set((state) => {
          const idx = state.openTabs.findIndex((t) => t.id === tabId);
          if (idx === -1) return;
          state.openTabs.splice(idx, 1);
          if (state.activeTabId === tabId) {
            const next = state.openTabs[idx] ?? state.openTabs[idx - 1] ?? null;
            state.activeTabId = next?.id ?? null;
          }
        }),

      setActiveTab: (tabId) =>
        set((state) => {
          if (state.openTabs.some((t) => t.id === tabId)) {
            state.activeTabId = tabId;
          }
        }),

      toggleFavorite: (id) =>
        set((state) => {
          const idx = state.favorites.indexOf(id);
          if (idx >= 0) {
            state.favorites.splice(idx, 1);
          } else {
            state.favorites.push(id);
          }
        }),

      recordRecent: (item) =>
        set((state) => {
          state.recentItems = state.recentItems.filter((r) => r.id !== item.id);
          state.recentItems.unshift({
            ...item,
            visitedAt: new Date().toISOString(),
          });
          if (state.recentItems.length > 12) {
            state.recentItems.length = 12;
          }
        }),

      setCommandPaletteOpen: (open) =>
        set((state) => {
          state.commandPaletteOpen = open;
        }),

      setGlobalSearchOpen: (open) =>
        set((state) => {
          state.globalSearchOpen = open;
        }),

      setIdeaInboxOpen: (open) =>
        set((state) => {
          state.ideaInboxOpen = open;
        }),

      toggleZenMode: () =>
        set((state) => {
          state.zenMode = !state.zenMode;
        }),

      resetWorkspace: () =>
        set((state) => {
          state.openTabs = [];
          state.activeTabId = null;
          state.favorites = [];
          state.recentItems = [];
          state.commandPaletteOpen = false;
          state.globalSearchOpen = false;
          state.ideaInboxOpen = false;
          state.zenMode = false;
        }),
    })),
    { name: "scriptoria-workspace-store" },
  ),
);
