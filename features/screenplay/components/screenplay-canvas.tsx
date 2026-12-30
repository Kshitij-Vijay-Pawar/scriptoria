"use client";

import * as React from "react";
import StarterKit from "@tiptap/starter-kit";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import type { MentionEntityType } from "@/lib/db/schema/mentions";
import type { MentionCandidate } from "@/lib/mentions/mentions.service";
import type { ScreenplayElementType } from "@/lib/screenplay/types";
import { useEditorStore } from "@/stores/use-editor-store";
import { useCopilotStore } from "@/stores/copilot-store";
import { SCREENPLAY_EXTENSIONS } from "../extensions/screenplay-nodes";
import {
  detectMentionTrigger,
  extractStructuredMentions,
  parseSceneHeading,
  type DetectedTrigger,
  type ExtractedMentionRef,
} from "@/features/editor/mentions/scene-heading-parser";
import {
  filterSlashCommands,
  MentionPopover,
  type SlashCommandItem,
} from "@/features/editor/mentions/mention-popover";
import { EntityInspectorCard } from "@/features/editor/mentions/entity-inspector-card";

const VALID_ELEMENTS = new Set<string>([
  "sceneHeading",
  "action",
  "character",
  "dialogue",
  "parenthetical",
  "transition",
  "shot",
  "note",
  "heading1",
  "heading2",
  "heading3",
]);

function readActiveElement(nodeName: string | undefined): ScreenplayElementType {
  if (nodeName && VALID_ELEMENTS.has(nodeName)) {
    return nodeName as ScreenplayElementType;
  }
  return "action";
}

export interface ScreenplayCanvasProps {
  projectId: string;
  sceneId: string;
  initialContent: JSONContent;
  onChange: (
    content: JSONContent,
    heading: string,
    mentions: ExtractedMentionRef[],
  ) => void;
  onOpenCopilot?: () => void;
  onJumpToScene?: (sceneId: string) => void;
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
  projectId,
  sceneId,
  initialContent,
  onChange,
  onOpenCopilot,
  onJumpToScene,
}: ScreenplayCanvasProps) {
  const queryClient = useQueryClient();
  const avatarDisplayMode = useEditorStore((state) => state.avatarDisplayMode);
  const addCopilotReference = useCopilotStore((state) => state.addReference);

  // Keep latest callbacks/content in refs so Tiptap's editor-level handlers
  // never call stale closures (e.g. saving into the previous scene).
  const onChangeRef = React.useRef(onChange);
  const initialContentRef = React.useRef(initialContent);
  React.useEffect(() => {
    onChangeRef.current = onChange;
    initialContentRef.current = initialContent;
  });
  const visibility = useEditorStore((state) => state.visibility);

  const [activeElement, setActiveElement] =
    React.useState<ScreenplayElementType>("sceneHeading");
  const [activeHeadingText, setActiveHeadingText] = React.useState("");
  const [activeTrigger, setActiveTrigger] =
    React.useState<DetectedTrigger | null>(null);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const lastTriggerSignatureRef = React.useRef<string | null>(null);
  const [dismissedTriggerKey, setDismissedTriggerKey] = React.useState<
    string | null
  >(null);
  const [inspectedEntity, setInspectedEntity] = React.useState<{
    entityType: MentionEntityType;
    entityId: string;
  } | null>(null);

  const parsedHeading = React.useMemo(
    () =>
      activeElement === "sceneHeading"
        ? parseSceneHeading(activeHeadingText)
        : null,
    [activeElement, activeHeadingText],
  );

  const { data: candidates = [], isFetching: candidatesLoading } = useQuery({
    queryKey: [
      "mention-candidates",
      projectId,
      activeTrigger?.entityType,
      activeTrigger?.query,
    ],
    enabled:
      Boolean(activeTrigger) && activeTrigger?.entityType !== "command",
    queryFn: async (): Promise<MentionCandidate[]> => {
      if (!activeTrigger || activeTrigger.entityType === "command") return [];
      const params = new URLSearchParams({
        entityType: activeTrigger.entityType,
        q: activeTrigger.query,
      });
      const res = await fetch(
        `/api/projects/${projectId}/mentions?${params.toString()}`,
      );
      if (!res.ok) return [];
      const body = (await res.json()) as { candidates: MentionCandidate[] };
      return body.candidates;
    },
  });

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
      const { $from } = ed.state.selection;
      const el = readActiveElement($from.parent.type.name);
      setActiveElement(el);
      if (el === "sceneHeading") {
        setActiveHeadingText($from.parent.textContent);
      } else {
        setActiveHeadingText("");
      }

      const textBefore = $from.parent.textBetween(
        0,
        $from.parentOffset,
        undefined,
        "\ufffc",
      );
      const detected = detectMentionTrigger(textBefore);
      if (!detected) {
        setActiveTrigger(null);
        setDismissedTriggerKey(null);
        lastTriggerSignatureRef.current = null;
        return;
      }
      const key = `${$from.pos - detected.matchLength}:${detected.trigger}`;
      if (dismissedTriggerKey === key) {
        setActiveTrigger(null);
        return;
      }
      const sig = `${detected.trigger}:${detected.query}`;
      setActiveTrigger(detected);
      if (lastTriggerSignatureRef.current !== sig) {
        lastTriggerSignatureRef.current = sig;
        setSelectedIndex(0);
      }
    },
    onUpdate: ({ editor: ed }) => {
      const { $from } = ed.state.selection;
      const el = readActiveElement($from.parent.type.name);
      setActiveElement(el);
      if (el === "sceneHeading") {
        setActiveHeadingText($from.parent.textContent);
      }

      const textBefore = $from.parent.textBetween(
        0,
        $from.parentOffset,
        undefined,
        "\ufffc",
      );
      const detected = detectMentionTrigger(textBefore);
      if (!detected) {
        setActiveTrigger(null);
        setDismissedTriggerKey(null);
        lastTriggerSignatureRef.current = null;
      } else {
        const key = `${$from.pos - detected.matchLength}:${detected.trigger}`;
        if (dismissedTriggerKey !== key) {
          const sig = `${detected.trigger}:${detected.query}`;
          setActiveTrigger(detected);
          if (lastTriggerSignatureRef.current !== sig) {
            lastTriggerSignatureRef.current = sig;
            setSelectedIndex(0);
          }
        }
      }

      const json = ed.getJSON();
      onChangeRef.current(
        json,
        extractFirstHeading(json),
        extractStructuredMentions(json),
      );
    },
  });

  const [prevSceneId, setPrevSceneId] = React.useState(sceneId);
  if (prevSceneId !== sceneId) {
    setPrevSceneId(sceneId);
    setActiveTrigger(null);
    setInspectedEntity(null);
  }

  // Load content only when switching scenes (not on every parent refetch),
  // so the cursor and in-progress typing are never reset.
  React.useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.commands.setContent(initialContentRef.current, {
      emitUpdate: false,
    });
  }, [editor, sceneId]);

  function replaceTriggerWithMention(candidate: MentionCandidate) {
    if (!editor || !activeTrigger) return;
    const { from } = editor.state.selection;
    const deleteFrom = Math.max(0, from - activeTrigger.matchLength);

    editor
      .chain()
      .focus()
      .deleteRange({ from: deleteFrom, to: from })
      .insertEntityMention({
        entityType: candidate.entityType,
        entityId: candidate.entityId,
        label: candidate.label,
        trigger: activeTrigger.trigger,
        avatarUrl: candidate.avatarUrl ?? null,
      })
      .run();

    setActiveTrigger(null);
  }

  function applySlashCommand(command: SlashCommandItem) {
    if (!editor || !activeTrigger) return;
    const { from } = editor.state.selection;
    const deleteFrom = Math.max(0, from - activeTrigger.matchLength);

    if (command.element) {
      if (command.insertText === "()") {
        editor
          .chain()
          .focus()
          .deleteRange({ from: deleteFrom, to: from })
          .setScreenplayElement(command.element)
          .insertContent("()")
          .setTextSelection(deleteFrom + 1)
          .run();
      } else if (command.insertText) {
        editor
          .chain()
          .focus()
          .deleteRange({ from: deleteFrom, to: from })
          .setScreenplayElement(command.element)
          .insertContent(command.insertText)
          .run();
      } else {
        editor
          .chain()
          .focus()
          .deleteRange({ from: deleteFrom, to: from })
          .setScreenplayElement(command.element)
          .run();
      }
    } else {
      editor.chain().focus().deleteRange({ from: deleteFrom, to: from }).run();
      if (command.action === "open-ai") {
        onOpenCopilot?.();
      }
    }
    setActiveTrigger(null);
    lastTriggerSignatureRef.current = null;
  }

  // Ctrl+L / Cmd+L: attach selected text (or current line) as a reference in Copilot chat
  React.useEffect(() => {
    if (!editor) return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "l") {
        if (!editor || !editor.isFocused) return;
        e.preventDefault();
        const { from, to, $from } = editor.state.selection;
        const selected =
          from !== to
            ? editor.state.doc.textBetween(from, to, "\n").trim()
            : $from.parent.textContent.trim();
        if (!selected) return;

        const lineNumber = $from.index(0) + 1;
        let heading = "Current Scene";
        editor.state.doc.forEach((node) => {
          if (heading === "Current Scene" && node.type.name === "sceneHeading") {
            const h = node.textContent.trim();
            if (h) heading = h;
          }
        });

        addCopilotReference({
          id: `${sceneId}-${lineNumber}-${Date.now()}`,
          sceneId,
          sceneHeading: heading,
          lineNumber,
          text: selected,
        });
        onOpenCopilot?.();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [editor, sceneId, addCopilotReference, onOpenCopilot]);

  async function handleCreateInline(
    entityType: "character" | "location" | "prop",
    name: string,
  ) {
    const endpoint =
      entityType === "character"
        ? `/api/projects/${projectId}/characters`
        : entityType === "location"
          ? `/api/projects/${projectId}/locations`
          : `/api/projects/${projectId}/props`;

    const payload =
      entityType === "character"
        ? { name, role: "supporting" }
        : entityType === "location"
          ? { name, interiorExterior: "INT" }
          : { name };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return;
    const body = (await res.json()) as {
      character?: { id: string; name: string };
      location?: { id: string; name: string };
      prop?: { id: string; name: string };
    };
    const created = body.character ?? body.location ?? body.prop;
    if (!created) return;

    void queryClient.invalidateQueries({
      queryKey: ["mention-candidates", projectId],
    });

    replaceTriggerWithMention({
      entityType,
      entityId: created.id,
      label: created.name,
      aliases: [],
      appearanceCount: 0,
    });
  }

  function handleEditorKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!activeTrigger) return;

    const filteredCommands =
      activeTrigger.entityType === "command"
        ? filterSlashCommands(activeTrigger.query)
        : [];
    const itemsCount =
      activeTrigger.entityType === "command"
        ? filteredCommands.length
        : candidates.length;

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (editor) {
        const { from } = editor.state.selection;
        setDismissedTriggerKey(
          `${from - activeTrigger.matchLength}:${activeTrigger.trigger}`,
        );
      }
      setActiveTrigger(null);
      lastTriggerSignatureRef.current = null;
      return;
    }

    if (itemsCount === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex((prev) => (prev + 1) % itemsCount);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex((prev) => (prev - 1 + itemsCount) % itemsCount);
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      const safeIdx = Math.min(selectedIndex, itemsCount - 1);
      if (activeTrigger.entityType === "command") {
        const cmd = filteredCommands[safeIdx];
        if (cmd) applySlashCommand(cmd);
      } else {
        const cand = candidates[safeIdx];
        if (cand) replaceTriggerWithMention(cand);
      }
    }
  }

  function handleSheetClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = (e.target as HTMLElement).closest(
      "[data-entity-mention='true']",
    ) as HTMLElement | null;
    if (!target) return;
    const entityType = target.getAttribute("data-entity-type") as
      | MentionEntityType
      | null;
    const entityId = target.getAttribute("data-entity-id");
    if (entityType && entityId) {
      setInspectedEntity({ entityType, entityId });
    }
  }

  return (
    <div
      className="relative flex flex-1 flex-col items-center overflow-y-auto px-4 py-6"
      data-avatar-mode={avatarDisplayMode}
      data-hide-notes={visibility.showNotes ? undefined : "true"}
      data-hide-headings={visibility.showHeadings ? undefined : "true"}
      data-hide-shots={visibility.showShots ? undefined : "true"}
      data-hide-transitions={visibility.showTransitions ? undefined : "true"}
      data-hide-parentheticals={
        visibility.showParentheticals ? undefined : "true"
      }
    >
      {parsedHeading && (parsedHeading.sceneType || parsedHeading.location) ? (
        <div className="mb-3 flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-3 py-1 text-[11px] text-ink-secondary">
          <MapPin className="h-3 w-3 text-accent-ink" />
          {parsedHeading.sceneType ? (
            <span className="rounded-xs bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-primary">
              {parsedHeading.sceneType}
            </span>
          ) : null}
          <span className="font-medium text-ink-primary">
            {parsedHeading.location || "Location..."}
          </span>
          {parsedHeading.timeOfDay ? (
            <span className="text-ink-muted">• {parsedHeading.timeOfDay}</span>
          ) : null}
        </div>
      ) : null}

      <div
        className="screenplay-sheet relative rounded-xs"
        onKeyDownCapture={handleEditorKeyDown}
        onClick={handleSheetClick}
      >
        <EditorContent editor={editor} />

        {activeTrigger ? (
          <div className="sticky bottom-4 left-4 mt-2 inline-block">
            <MentionPopover
              trigger={activeTrigger}
              candidates={candidates}
              isLoading={candidatesLoading}
              selectedIndex={selectedIndex}
              onSelectIndex={setSelectedIndex}
              onSelectCandidate={replaceTriggerWithMention}
              onSelectCommand={applySlashCommand}
              onCreateInline={handleCreateInline}
              onDismiss={() => setActiveTrigger(null)}
            />
          </div>
        ) : null}
      </div>

      {inspectedEntity ? (
        <div className="fixed bottom-6 right-6 z-50">
          <EntityInspectorCard
            projectId={projectId}
            entityType={inspectedEntity.entityType}
            entityId={inspectedEntity.entityId}
            onClose={() => setInspectedEntity(null)}
            onJumpToScene={onJumpToScene}
          />
        </div>
      ) : null}
    </div>
  );
}
