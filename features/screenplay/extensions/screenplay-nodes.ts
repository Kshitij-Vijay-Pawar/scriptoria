import {
  Node,
  mergeAttributes,
  type Editor,
  type KeyboardShortcutCommand,
} from "@tiptap/core";
import type { ScreenplayElementType } from "@/lib/screenplay/types";
import { EntityMentionNode } from "@/features/editor/mentions/entity-mention-node";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    screenplayElement: {
      setScreenplayElement: (type: ScreenplayElementType) => ReturnType;
    };
  }
}

const NEXT_ON_ENTER: Record<ScreenplayElementType, ScreenplayElementType> = {
  sceneHeading: "action",
  action: "action",
  character: "dialogue",
  parenthetical: "dialogue",
  dialogue: "action",
  transition: "sceneHeading",
  shot: "action",
  note: "action",
  heading1: "action",
  heading2: "action",
  heading3: "action",
};

const NEXT_ON_TAB: Record<ScreenplayElementType, ScreenplayElementType> = {
  sceneHeading: "action",
  action: "character",
  character: "parenthetical",
  dialogue: "parenthetical",
  parenthetical: "dialogue",
  transition: "action",
  shot: "action",
  note: "action",
  heading1: "heading2",
  heading2: "heading3",
  heading3: "action",
};

const PREV_ON_SHIFT_TAB: Record<ScreenplayElementType, ScreenplayElementType> = {
  sceneHeading: "action",
  action: "sceneHeading",
  character: "action",
  dialogue: "character",
  parenthetical: "dialogue",
  transition: "action",
  shot: "action",
  note: "action",
  heading1: "action",
  heading2: "heading1",
  heading3: "heading2",
};

const SCENE_HEADING_PREFIX_RE = /^(?:INT\.\/EXT\.|EXT\.\/INT\.|I\/E\.|INT\.|EXT\.)\s/i;
const TRANSITION_RE = /^(?:FADE IN:|FADE OUT\.|FADE TO BLACK\.|CUT TO BLACK\.|[A-Z\s]{2,}TO:)$/;
const SHOT_PREFIX_RE = /^(?:CLOSE ON|ANGLE ON|WIDE SHOT|POV|INSERT|BACK TO SCENE|INTERCUT|MONTAGE|SERIES OF SHOTS)\b/i;

const PREFIX_TRIGGERS: Array<{
  pattern: RegExp;
  target: ScreenplayElementType;
}> = [
  { pattern: /^###\s/, target: "heading3" },
  { pattern: /^##\s/, target: "heading2" },
  { pattern: /^#\s/, target: "heading1" },
  { pattern: /^\/\/\s/, target: "note" },
  { pattern: /^@\s/, target: "character" },
  { pattern: /^''\s/, target: "dialogue" },
];

function detectPrefixTrigger(
  current: ScreenplayElementType,
  text: string,
): { target: ScreenplayElementType; stripLength: number } | null {
  for (const rule of PREFIX_TRIGGERS) {
    if (current === rule.target) continue;
    const match = text.match(rule.pattern);
    if (match) {
      return { target: rule.target, stripLength: match[0].length };
    }
  }
  return null;
}

function detectAutoElement(
  current: ScreenplayElementType,
  text: string,
): ScreenplayElementType | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (current === "action") {
    if (SCENE_HEADING_PREFIX_RE.test(trimmed)) return "sceneHeading";
    if (TRANSITION_RE.test(trimmed)) return "transition";
    if (SHOT_PREFIX_RE.test(trimmed)) return "shot";
    if (trimmed.startsWith("//") && trimmed.length > 2) return "note";
  }

  if (
    (current === "dialogue" || current === "character") &&
    trimmed.startsWith("(")
  ) {
    return "parenthetical";
  }

  return null;
}

function getCurrentElementType(editor: Editor): ScreenplayElementType {
  const { $from } = editor.state.selection;
  const name = $from.parent.type.name as ScreenplayElementType;
  if (name in NEXT_ON_ENTER) return name;
  return "action";
}

function createScreenplayNode(
  name: ScreenplayElementType,
  className: string,
  placeholder: string,
) {
  return Node.create({
    name,
    group: "block",
    content: "inline*",
    defining: true,

    parseHTML() {
      return [{ tag: `p[data-sp-type="${name}"]` }];
    },

    renderHTML({ HTMLAttributes }) {
      return [
        "p",
        mergeAttributes(HTMLAttributes, {
          "data-sp-type": name,
          class: className,
        }),
        0,
      ];
    },

    addCommands() {
      return {
        setScreenplayElement:
          (type: ScreenplayElementType) =>
          ({ commands }) => {
            return commands.setNode(type);
          },
      };
    },

    onUpdate() {
      if (name !== "action") return;
      const { editor } = this;
      const { $from } = editor.state.selection;
      const current = getCurrentElementType(editor);
      const text = $from.parent.textContent;

      const prefixMatch = detectPrefixTrigger(current, text);
      if (prefixMatch) {
        const blockStart = $from.start();
        editor
          .chain()
          .deleteRange({
            from: blockStart,
            to: blockStart + prefixMatch.stripLength,
          })
          .setNode(prefixMatch.target)
          .run();
        return;
      }

      const detected = detectAutoElement(current, text);
      if (detected && detected !== current) {
        editor.commands.setNode(detected);
      }
    },

    addKeyboardShortcuts(): Record<string, KeyboardShortcutCommand> {
      if (name !== "action") return {};

      return {
        Enter: ({ editor }) => {
          const current = getCurrentElementType(editor);
          const { $from } = editor.state.selection;
          const text = $from.parent.textContent.trim();
          const isEmpty = text.length === 0 || (current === "parenthetical" && text === "()");

          // If pressing Enter on an empty formatted line, drop back to normal Action
          if (isEmpty && current !== "action" && current !== "sceneHeading") {
            if (text === "()") {
              return editor
                .chain()
                .deleteRange({ from: $from.start(), to: $from.end() })
                .setNode("action")
                .run();
            }
            return editor.commands.setNode("action");
          }

          // If inside a parenthetical like (whispering|), jump past ")" before creating the dialogue line
          if (current === "parenthetical" && $from.pos < $from.end()) {
            return editor
              .chain()
              .setTextSelection($from.end())
              .splitBlock()
              .setNode("dialogue")
              .run();
          }

          // Auto-promote transition / scene heading on Enter if typed in Action
          const detected = detectAutoElement(current, text);
          if (detected && detected !== current) {
            const nextAfterDetected = NEXT_ON_ENTER[detected];
            return editor
              .chain()
              .setNode(detected)
              .splitBlock()
              .setNode(nextAfterDetected)
              .run();
          }

          const nextType = NEXT_ON_ENTER[current];
          return editor
            .chain()
            .splitBlock()
            .setNode(nextType)
            .run();
        },

        Backspace: ({ editor }) => {
          const current = getCurrentElementType(editor);
          const { $from, empty } = editor.state.selection;
          const text = $from.parent.textContent.trim();

          if (empty && $from.parentOffset === 0 && text.length === 0 && current !== "action") {
            return editor.commands.setNode("action");
          }
          return false;
        },

        Tab: ({ editor }) => {
          const current = getCurrentElementType(editor);
          const nextType = NEXT_ON_TAB[current];
          return editor.commands.setNode(nextType);
        },

        "Shift-Tab": ({ editor }) => {
          const current = getCurrentElementType(editor);
          const prevType = PREV_ON_SHIFT_TAB[current];
          return editor.commands.setNode(prevType);
        },

        "Mod-1": ({ editor }) => editor.commands.setNode("sceneHeading"),
        "Mod-2": ({ editor }) => editor.commands.setNode("action"),
        "Mod-3": ({ editor }) => editor.commands.setNode("character"),
        "Mod-4": ({ editor }) => editor.commands.setNode("dialogue"),
        "Mod-5": ({ editor }) => editor.commands.setNode("parenthetical"),
        "Mod-6": ({ editor }) => editor.commands.setNode("transition"),
        "Mod-7": ({ editor }) => editor.commands.setNode("shot"),
        "Mod-8": ({ editor }) => editor.commands.setNode("note"),
      };
    },
  });
}

export const SceneHeadingNode = createScreenplayNode(
  "sceneHeading",
  "sp-scene-heading",
  "INT. LOCATION - DAY",
);

export const ActionNode = createScreenplayNode(
  "action",
  "sp-action",
  "Action description...",
);

export const CharacterNode = createScreenplayNode(
  "character",
  "sp-character",
  "CHARACTER NAME",
);

export const DialogueNode = createScreenplayNode(
  "dialogue",
  "sp-dialogue",
  "Dialogue...",
);

export const ParentheticalNode = createScreenplayNode(
  "parenthetical",
  "sp-parenthetical",
  "(beat)",
);

export const TransitionNode = createScreenplayNode(
  "transition",
  "sp-transition",
  "CUT TO:",
);

export const ShotNode = createScreenplayNode(
  "shot",
  "sp-shot",
  "CLOSE ON - OBJECT",
);

export const NoteNode = createScreenplayNode(
  "note",
  "sp-note",
  "Private writer note (// comment)...",
);

export const Heading1Node = createScreenplayNode(
  "heading1",
  "sp-heading-1",
  "Heading 1...",
);

export const Heading2Node = createScreenplayNode(
  "heading2",
  "sp-heading-2",
  "Heading 2...",
);

export const Heading3Node = createScreenplayNode(
  "heading3",
  "sp-heading-3",
  "Heading 3...",
);

export const ScreenplayDocument = Node.create({
  name: "doc",
  topNode: true,
  content: "block+",
});

export const SCREENPLAY_EXTENSIONS = [
  ScreenplayDocument,
  SceneHeadingNode,
  ActionNode,
  CharacterNode,
  DialogueNode,
  ParentheticalNode,
  TransitionNode,
  ShotNode,
  NoteNode,
  Heading1Node,
  Heading2Node,
  Heading3Node,
  EntityMentionNode,
];
