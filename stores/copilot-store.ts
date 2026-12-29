"use client";

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type { CopilotActionType } from "@/lib/validators/ai";

interface CopilotState {
  isOpen: boolean;
  isStreaming: boolean;
  conversationId: string | null;
  lastAction: CopilotActionType | null;
  streamedText: string;
  error: string | null;

  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  startStream: (action: CopilotActionType) => void;
  appendChunk: (chunk: string) => void;
  setConversationId: (id: string | null) => void;
  finishStream: () => void;
  setError: (message: string | null) => void;
  clearOutput: () => void;
}

export const useCopilotStore = create<CopilotState>()(
  devtools(
    immer((set) => ({
      isOpen: false,
      isStreaming: false,
      conversationId: null,
      lastAction: null,
      streamedText: "",
      error: null,

      setOpen: (open) =>
        set((state) => {
          state.isOpen = open;
        }),

      toggleOpen: () =>
        set((state) => {
          state.isOpen = !state.isOpen;
        }),

      startStream: (action) =>
        set((state) => {
          state.isStreaming = true;
          state.lastAction = action;
          state.streamedText = "";
          state.error = null;
        }),

      appendChunk: (chunk) =>
        set((state) => {
          state.streamedText += chunk;
        }),

      setConversationId: (id) =>
        set((state) => {
          state.conversationId = id;
        }),

      finishStream: () =>
        set((state) => {
          state.isStreaming = false;
        }),

      setError: (message) =>
        set((state) => {
          state.isStreaming = false;
          state.error = message;
        }),

      clearOutput: () =>
        set((state) => {
          state.streamedText = "";
          state.error = null;
          state.lastAction = null;
        }),
    })),
    { name: "scriptoria-copilot-store" },
  ),
);
