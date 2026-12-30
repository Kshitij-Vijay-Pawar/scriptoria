import type { JSONContent } from "@tiptap/react";

export type ScreenplayElementType =
  | "sceneHeading"
  | "action"
  | "character"
  | "dialogue"
  | "parenthetical"
  | "transition"
  | "shot"
  | "note"
  | "heading1"
  | "heading2"
  | "heading3";

export interface EditorVisibilityOptions {
  showNotes: boolean;
  showHeadings: boolean;
  showShots: boolean;
  showTransitions: boolean;
  showParentheticals: boolean;
}

export type AvatarDisplayMode = "inline" | "cues" | "hover-only" | "hidden";

export type SaveStatus =
  | "saved"
  | "saving"
  | "unsaved"
  | "offline"
  | "conflict"
  | "error";

export type StudioTheme = "paper" | "darkroom" | "sepia" | "high-contrast";

export interface SceneItem {
  index: number;
  heading: string;
  pos: number;
}

export interface ScriptSnapshot {
  id: string;
  title: string;
  author: string;
  logline: string;
  content: JSONContent;
  version: number;
  updatedAt: string;
}

export const ELEMENT_LABELS: Record<
  ScreenplayElementType,
  { label: string; short: string; shortcut: string; placeholder: string }
> = {
  sceneHeading: {
    label: "Scene Heading",
    short: "Scene",
    shortcut: "Ctrl+1",
    placeholder: "INT. LOCATION - DAY",
  },
  action: {
    label: "Action",
    short: "Action",
    shortcut: "Ctrl+2",
    placeholder: "Describe the action...",
  },
  character: {
    label: "Character",
    short: "Character",
    shortcut: "Ctrl+3",
    placeholder: "CHARACTER NAME",
  },
  dialogue: {
    label: "Dialogue",
    short: "Dialogue",
    shortcut: "Ctrl+4",
    placeholder: "Speak the line...",
  },
  parenthetical: {
    label: "Parenthetical",
    short: "Paren.",
    shortcut: "Ctrl+5",
    placeholder: "(beat)",
  },
  transition: {
    label: "Transition",
    short: "Trans.",
    shortcut: "Ctrl+6",
    placeholder: "CUT TO:",
  },
  shot: {
    label: "Shot",
    short: "Shot",
    shortcut: "Ctrl+7",
    placeholder: "CLOSE ON - OBJECT",
  },
  note: {
    label: "Writer Note",
    short: "Note",
    shortcut: "//",
    placeholder: "Private note (// comment)...",
  },
  heading1: {
    label: "Heading 1",
    short: "H1",
    shortcut: "#",
    placeholder: "Heading 1...",
  },
  heading2: {
    label: "Heading 2",
    short: "H2",
    shortcut: "##",
    placeholder: "Heading 2...",
  },
  heading3: {
    label: "Heading 3",
    short: "H3",
    shortcut: "###",
    placeholder: "Heading 3...",
  },
};
