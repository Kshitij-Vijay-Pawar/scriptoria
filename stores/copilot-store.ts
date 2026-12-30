"use client";

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type { CopilotActionType } from "@/lib/validators/ai";
import type { CopilotAction } from "@/lib/ai/copilot-actions";

export interface CopilotLineReference {
  id: string;
  sceneId: string;
  sceneHeading: string;
  lineNumber: number;
  text: string;
}

export interface PendingCopilotProposal {
  messageId: string;
  actions: CopilotAction[];
  activeActionIndex: number | null;
  status: "pending" | "applying";
  error?: string | null;
}

interface CopilotState {
  isOpen: boolean;
  isStreaming: boolean;
  conversationId: string | null;
  lastAction: CopilotActionType | null;
  streamedText: string;
  error: string | null;
  pendingProposal: PendingCopilotProposal | null;
  references: CopilotLineReference[];
  focusSignal: number;

  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  startStream: (action: CopilotActionType) => void;
  appendChunk: (chunk: string) => void;
  setConversationId: (id: string | null) => void;
  finishStream: () => void;
  setError: (message: string | null) => void;
  clearOutput: () => void;

  setPendingProposal: (proposal: PendingCopilotProposal | null) => void;
  setActiveReviewIndex: (index: number | null) => void;
  removePendingAction: (index: number) => void;
  setProposalStatus: (status: "pending" | "applying", error?: string | null) => void;
  addReference: (ref: CopilotLineReference) => void;
  removeReference: (id: string) => void;
  clearReferences: () => void;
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
      pendingProposal: null,
      references: [],
      focusSignal: 0,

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

      setPendingProposal: (proposal) =>
        set((state) => {
          state.pendingProposal = proposal;
        }),

      setActiveReviewIndex: (index) =>
        set((state) => {
          if (state.pendingProposal) {
            state.pendingProposal.activeActionIndex = index;
          }
        }),

      removePendingAction: (index) =>
        set((state) => {
          if (!state.pendingProposal) return;
          state.pendingProposal.actions.splice(index, 1);
          if (state.pendingProposal.actions.length === 0) {
            state.pendingProposal = null;
            return;
          }
          const curr = state.pendingProposal.activeActionIndex;
          if (curr !== null) {
            state.pendingProposal.activeActionIndex = Math.min(
              curr,
              state.pendingProposal.actions.length - 1,
            );
          }
        }),

      setProposalStatus: (status, error = null) =>
        set((state) => {
          if (state.pendingProposal) {
            state.pendingProposal.status = status;
            state.pendingProposal.error = error;
          }
        }),

      addReference: (ref) =>
        set((state) => {
          const exists = state.references.some(
            (r) =>
              r.sceneId === ref.sceneId &&
              r.lineNumber === ref.lineNumber &&
              r.text === ref.text,
          );
          if (!exists) {
            state.references.push(ref);
          }
          state.focusSignal += 1;
        }),

      removeReference: (id) =>
        set((state) => {
          state.references = state.references.filter((r) => r.id !== id);
        }),

      clearReferences: () =>
        set((state) => {
          state.references = [];
        }),
    })),
    { name: "scriptoria-copilot-store" },
  ),
);
