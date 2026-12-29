import {
  Node,
  mergeAttributes,
  type Editor,
  type KeyboardShortcutCommand,
} from "@tiptap/core";
import type { ScreenplayElementType } from "@/lib/screenplay/types";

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
};

const NEXT_ON_TAB: Record<ScreenplayElementType, ScreenplayElementType> = {
  sceneHeading: "action",
  action: "character",
  character: "parenthetical",
  dialogue: "parenthetical",
  parenthetical: "dialogue",
  transition: "action",
};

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
          "data-placeholder": placeholder,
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

    addKeyboardShortcuts(): Record<string, KeyboardShortcutCommand> {
      if (name !== "action") return {};

      return {
        Enter: ({ editor }) => {
          const current = getCurrentElementType(editor);
          const { $from } = editor.state.selection;
          const isEmpty = $from.parent.textContent.trim().length === 0;

          // If pressing Enter on an empty Character/Dialogue/Parenthetical, drop back to Action
          if (isEmpty && current !== "action" && current !== "sceneHeading") {
            return editor.commands.setNode("action");
          }

          const nextType = NEXT_ON_ENTER[current];
          return editor
            .chain()
            .splitBlock()
            .setNode(nextType)
            .run();
        },

        Tab: ({ editor }) => {
          const current = getCurrentElementType(editor);
          const nextType = NEXT_ON_TAB[current];
          return editor.commands.setNode(nextType);
        },

        "Shift-Tab": ({ editor }) => {
          return editor.commands.setNode("action");
        },

        "Mod-1": ({ editor }) => editor.commands.setNode("sceneHeading"),
        "Mod-2": ({ editor }) => editor.commands.setNode("action"),
        "Mod-3": ({ editor }) => editor.commands.setNode("character"),
        "Mod-4": ({ editor }) => editor.commands.setNode("dialogue"),
        "Mod-5": ({ editor }) => editor.commands.setNode("parenthetical"),
        "Mod-6": ({ editor }) => editor.commands.setNode("transition"),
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
];
