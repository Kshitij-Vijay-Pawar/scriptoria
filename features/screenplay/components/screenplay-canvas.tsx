"use client";

import * as React from "react";
import StarterKit from "@tiptap/starter-kit";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import {
  ELEMENT_LABELS,
  type ScreenplayElementType,
} from "@/lib/screenplay/types";
import { SCREENPLAY_EXTENSIONS } from "../extensions/screenplay-nodes";
import { cn } from "@/lib/utils";

const ELEMENT_ORDER: ScreenplayElementType[] = [
  "sceneHeading",
  "action",
  "character",
  "dialogue",
  "parenthetical",
  "transition",
];

const VALID_ELEMENTS = new Set<string>(ELEMENT_ORDER);

function readActiveElement(nodeName: string | undefined): ScreenplayElementType {
  if (nodeName && VALID_ELEMENTS.has(nodeName)) {
    return nodeName as ScreenplayElementType;
  }
  return "action";
}

export interface ScreenplayCanvasProps {
  sceneId: string;
  initialContent: JSONContent;
  onChange: (content: JSONContent, heading: string) => void;
}

function extractFirstHeading(content: JSONContent): string {
  const firstHeading = content.content?.find(
    (node) => node.type === "sceneHeading",
  );
  const text = firstHeading?.content
    ?.map((n) => (typeof n.text === "string" ? n.text : ""))
    .join("")
    .trim();
  return text || "INT. UNTITLED - DAY";
}

export function ScreenplayCanvas({
  sceneId,
  initialContent,
  onChange,
}: ScreenplayCanvasProps) {
  const [activeElement, setActiveElement] =
    React.useState<ScreenplayElementType>("sceneHeading");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        document: false,
        paragraph: false,
        heading: false,
        blockquote: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        codeBlock: false,
        horizontalRule: false,
      }),
      ...SCREENPLAY_EXTENSIONS,
    ],
    content: initialContent,
    onSelectionUpdate: ({ editor: ed }) => {
      const nodeName = ed.state.selection.$from.parent.type.name;
      setActiveElement(readActiveElement(nodeName));
    },
    onUpdate: ({ editor: ed }) => {
      const nodeName = ed.state.selection.$from.parent.type.name;
      setActiveElement(readActiveElement(nodeName));
      const json = ed.getJSON();
      onChange(json, extractFirstHeading(json));
    },
  });

  // Reset editor content when switching scenes
  React.useEffect(() => {
    if (!editor) return;
    editor.commands.setContent(initialContent, { emitUpdate: false });
  }, [editor, sceneId, initialContent]);

  return (
    <div className="flex flex-1 flex-col items-center overflow-y-auto px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-center gap-1 rounded-md border border-border-subtle bg-elevated p-1 shadow-2xs">
        {ELEMENT_ORDER.map((type) => {
          const meta = ELEMENT_LABELS[type];
          const isActive = activeElement === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => editor?.commands.setScreenplayElement(type)}
              className={cn(
                "rounded-sm px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                isActive
                  ? "bg-accent-ink text-elevated"
                  : "text-ink-secondary hover:bg-surface hover:text-ink-primary",
              )}
              title={`${meta.label} (${meta.shortcut})`}
            >
              {meta.short}
            </button>
          );
        })}
      </div>

      <div className="screenplay-sheet rounded-xs">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
