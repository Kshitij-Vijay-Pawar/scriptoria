import type { JSONContent } from "@tiptap/react";

export type ScreenplayElementType =
  | "sceneHeading"
  | "action"
  | "character"
  | "dialogue"
  | "parenthetical"
  | "transition";

export type SaveStatus =
  | "saved"
  | "saving"
  | "unsaved"
  | "offline"
  | "conflict"
  | "error";

export type StudioTheme = "paper" | "darkroom";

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
};

export const SAMPLE_SHORT_FILM: JSONContent = {
  type: "doc",
  content: [
    {
      type: "sceneHeading",
      content: [{ type: "text", text: "INT. ROXY THEATER - PROJECTION BOOTH - NIGHT" }],
    },
    {
      type: "action",
      content: [
        {
          type: "text",
          text: "Dust motes drift through a trembling cone of silver light. The rhythmic CLACK-CLACK of a 35mm projector fills the cramped booth.",
        },
      ],
    },
    {
      type: "action",
      content: [
        {
          type: "text",
          text: "ARJUN (60s), ink-stained fingers, eyes sharp behind thick spectacles, threads a final reel with practiced grace.",
        },
      ],
    },
    {
      type: "character",
      content: [{ type: "text", text: "MAYA (O.S.)" }],
    },
    {
      type: "dialogue",
      content: [{ type: "text", text: "They already took the marquee down, Dad. Nobody is coming." }],
    },
    {
      type: "action",
      content: [
        {
          type: "text",
          text: "Arjun doesn't look away from the sprockets. He flips the carbon-arc switch. The lamp HUMS to life.",
        },
      ],
    },
    {
      type: "character",
      content: [{ type: "text", text: "ARJUN" }],
    },
    {
      type: "parenthetical",
      content: [{ type: "text", text: "(softly)" }],
    },
    {
      type: "dialogue",
      content: [{ type: "text", text: "A film doesn't need a crowd to be alive. It only needs a dark room and one pair of eyes." }],
    },
    {
      type: "transition",
      content: [{ type: "text", text: "CUT TO:" }],
    },
    {
      type: "sceneHeading",
      content: [{ type: "text", text: "INT. ROXY THEATER - AUDITORIUM - CONTINUOUS" }],
    },
    {
      type: "action",
      content: [
        {
          type: "text",
          text: "Two hundred empty velvet seats. In the very last row, MAYA (28) sits alone, holding a folded demolition notice. The screen flickers—and illuminates her face.",
        },
      ],
    },
  ],
};
