"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  MessageSquare,
  Send,
  Trash2,
} from "lucide-react";
import type { JSONContent } from "@tiptap/react";
import type { ProjectAccessRole, Scene } from "@/lib/db/schema";
import type { ScriptTree } from "@/lib/screenplay/script.service";
import { authClient } from "@/lib/auth/client";
import { Badge, Button, EmptyState, Skeleton, Textarea } from "@/components/ui";
import { StudioHeaderPortal } from "@/components/layout/studio-header-portal";
import { cn } from "@/lib/utils";

interface ReviewNoteItem {
  id: string;
  sceneId: string;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  lineNumber: number;
  lineExcerpt: string | null;
  content: string;
  resolved: boolean;
  createdAt: string;
}

interface ParsedScriptLine {
  lineNumber: number;
  type: string;
  text: string;
}

function extractLinesFromScene(scene: Scene): ParsedScriptLine[] {
  const doc = scene.screenplayBlocks as unknown as JSONContent;
  const blocks = Array.isArray(doc?.content) ? doc.content : [];
  const lines: ParsedScriptLine[] = [];

  for (const block of blocks) {
    const type = block.type ?? "action";
    if (type === "note") continue;
    const text = (block.content ?? [])
      .map((c) =>
        c.type === "entityMention"
          ? String(c.attrs?.label ?? "")
          : (c.text ?? ""),
      )
      .join("")
      .trim();

    if (!text) continue;
    lines.push({
      lineNumber: lines.length + 1,
      type,
      text,
    });
  }

  return lines;
}

export interface ScriptReviewWorkspaceProps {
  projectId: string;
}

export function ScriptReviewWorkspace({
  projectId,
}: ScriptReviewWorkspaceProps) {
  const queryClient = useQueryClient();
  const session = authClient.useSession();
  const currentUserId = session.data?.user?.id ?? null;

  const [activeSceneId, setActiveSceneId] = React.useState<string | null>(null);
  const [selectedLineNumber, setSelectedLineNumber] = React.useState<number>(1);
  const [noteContent, setNoteContent] = React.useState("");
  const [showResolved, setShowResolved] = React.useState(true);
  const [mobileTab, setMobileTab] = React.useState<
    "script" | "notes" | "scenes"
  >("script");

  const { data: projectInfo } = useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}`);
      if (!res.ok) return null;
      return (await res.json()) as {
        project: { id: string; title: string };
        role: ProjectAccessRole;
      };
    },
  });

  const {
    data: script,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["project-script-tree", projectId],
    queryFn: async (): Promise<ScriptTree> => {
      const listRes = await fetch(`/api/projects/${projectId}/scripts`);
      if (!listRes.ok) throw new Error("Failed to load script");
      const { scripts: existing } = (await listRes.json()) as {
        scripts: Array<{ id: string }>;
      };
      const first = existing[0];
      if (!first) throw new Error("No script created for this story yet.");
      const treeRes = await fetch(`/api/scripts/${first.id}`);
      if (!treeRes.ok) throw new Error("Failed to load script scenes");
      const { script: tree } = (await treeRes.json()) as {
        script: ScriptTree;
      };
      return tree;
    },
  });

  const allScenes = React.useMemo(() => {
    if (!script) return [];
    return script.acts.flatMap((a) => a.sequences.flatMap((s) => s.scenes));
  }, [script]);

  const activeScene = React.useMemo(() => {
    if (allScenes.length === 0) return null;
    if (activeSceneId) {
      return allScenes.find((s) => s.id === activeSceneId) ?? allScenes[0]!;
    }
    return allScenes[0]!;
  }, [allScenes, activeSceneId]);

  const lines = React.useMemo(
    () => (activeScene ? extractLinesFromScene(activeScene) : []),
    [activeScene],
  );

  const selectedLine =
    lines.find((l) => l.lineNumber === selectedLineNumber) ?? lines[0] ?? null;

  const { data: notes = [] } = useQuery({
    queryKey: ["scene-review-notes", projectId, activeScene?.id],
    enabled: Boolean(activeScene?.id),
    queryFn: async (): Promise<ReviewNoteItem[]> => {
      const res = await fetch(
        `/api/projects/${projectId}/review-notes?sceneId=${activeScene!.id}`,
      );
      if (!res.ok) return [];
      const body = (await res.json()) as { notes: ReviewNoteItem[] };
      return body.notes;
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: async () => {
      if (!activeScene) return;
      const res = await fetch(`/api/projects/${projectId}/review-notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneId: activeScene.id,
          lineNumber: selectedLineNumber,
          lineExcerpt: selectedLine?.text.slice(0, 140) ?? null,
          content: noteContent,
        }),
      });
      if (!res.ok) throw new Error("Failed to add note");
      return res.json();
    },
    onSuccess: () => {
      setNoteContent("");
      void queryClient.invalidateQueries({
        queryKey: ["scene-review-notes", projectId, activeScene?.id],
      });
    },
  });

  const resolveNoteMutation = useMutation({
    mutationFn: async ({
      noteId,
      resolved,
    }: {
      noteId: string;
      resolved: boolean;
    }) => {
      const res = await fetch(`/api/projects/${projectId}/review-notes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId, resolved }),
      });
      if (!res.ok) throw new Error("Failed to update note");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["scene-review-notes", projectId, activeScene?.id],
      });
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: async (noteId: string) => {
      const res = await fetch(`/api/projects/${projectId}/review-notes`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId }),
      });
      if (!res.ok) throw new Error("Failed to delete note");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["scene-review-notes", projectId, activeScene?.id],
      });
    },
  });

  const notesByLine = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const n of notes) {
      if (!n.resolved) {
        map.set(n.lineNumber, (map.get(n.lineNumber) ?? 0) + 1);
      }
    }
    return map;
  }, [notes]);

  const visibleNotes = showResolved ? notes : notes.filter((n) => !n.resolved);
  const accessRole = projectInfo?.role ?? "commenter";
  const isOwner = accessRole === "owner";

  function focusLine(lineNum: number) {
    setSelectedLineNumber(lineNum);
    const el = document.getElementById(`review-line-${lineNum}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-[540px] w-full" />
      </div>
    );
  }

  if (error || !script) {
    return (
      <EmptyState
        title="Could not open read mode"
        description={error instanceof Error ? error.message : "Script not found"}
      />
    );
  }

  return (
    <div className="-mx-3 -my-4 flex h-[calc(100vh-3rem)] flex-col sm:-mx-6 sm:-my-8">
      <StudioHeaderPortal>
        <div className="flex min-w-0 items-center gap-2 border-l border-border-subtle pl-2 sm:pl-3">
          <BookOpen className="h-4 w-4 shrink-0 text-accent-ink" />
          <span className="truncate font-serif text-sm text-ink-primary">
            {script.title}
          </span>
          <Badge
            variant={accessRole === "commenter" ? "seal" : "ink"}
            className="hidden sm:inline-flex"
          >
            {accessRole === "commenter"
              ? "Read Only • Can Leave Notes"
              : accessRole === "editor"
                ? "Read & Update • Review Mode"
                : "Owner • Review Mode"}
          </Badge>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs">
          {accessRole !== "commenter" ? (
            <Link
              href={`/studio/${projectId}/write`}
              className="font-medium text-accent-ink hover:underline"
            >
              Switch to Editor →
            </Link>
          ) : null}
        </div>
      </StudioHeaderPortal>

      {/* Mobile / Tablet View Switcher */}
      <div className="grid shrink-0 grid-cols-3 border-b border-border-subtle bg-surface p-1 text-xs lg:hidden">
        {(
          [
            { id: "script", label: "Script" },
            { id: "notes", label: `Notes (${notes.length})` },
            { id: "scenes", label: `Scenes (${allScenes.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileTab(tab.id)}
            className={cn(
              "rounded-sm py-1.5 text-center font-medium transition-colors cursor-pointer",
              mobileTab === tab.id
                ? "bg-elevated text-ink-primary shadow-2xs"
                : "text-ink-secondary hover:text-ink-primary",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3-Column Read & Notes Layout (tabbed on mobile/tablet, 3-col on desktop/TV) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left: Scene List */}
        <aside
          className={cn(
            "shrink-0 flex-col overflow-y-auto border-r border-border-subtle bg-surface p-3 lg:flex lg:w-56",
            mobileTab === "scenes" ? "flex w-full" : "hidden",
          )}
        >
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Scenes
          </p>
          <div className="mt-2 space-y-3">
            {script.acts.map((act) => (
              <div key={act.id}>
                <p className="px-1 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                  {act.title}
                </p>
                <div className="mt-1 space-y-0.5">
                  {act.sequences.flatMap((seq) =>
                    seq.scenes.map((sc) => {
                      const isActive = sc.id === activeScene?.id;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => {
                            setActiveSceneId(sc.id);
                            setSelectedLineNumber(1);
                            setMobileTab("script");
                          }}
                          className={cn(
                            "flex w-full items-center gap-1.5 rounded-sm px-2 py-1.5 text-left text-xs transition-colors cursor-pointer",
                            isActive
                              ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                              : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                          )}
                        >
                          <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                            {sc.sceneNumber ?? sc.orderIndex + 1}
                          </span>
                          <span className="truncate">{sc.heading}</span>
                        </button>
                      );
                    }),
                  )}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Center: Numbered Read-Only Screenplay Sheet */}
        <div
          className={cn(
            "flex-1 overflow-y-auto bg-canvas px-3 py-4 sm:px-4 sm:py-6 lg:block",
            mobileTab === "script" ? "block" : "hidden",
          )}
        >
          {!activeScene ? (
            <EmptyState
              title="No scenes yet"
              description="This script has no scenes to read yet."
            />
          ) : (
            <div className="screenplay-sheet mx-auto rounded-md">
              {lines.length === 0 ? (
                <p className="font-sans text-xs italic text-ink-muted">
                  This scene is empty.
                </p>
              ) : (
                <div className="space-y-1">
                  {lines.map((line) => {
                    const isSelected = line.lineNumber === selectedLineNumber;
                    const noteCount = notesByLine.get(line.lineNumber) ?? 0;

                    return (
                      <div
                        key={line.lineNumber}
                        id={`review-line-${line.lineNumber}`}
                        onClick={() => setSelectedLineNumber(line.lineNumber)}
                        className={cn(
                          "group relative -mx-3 flex items-baseline gap-3 rounded-sm px-3 py-0.5 transition-colors cursor-pointer",
                          isSelected
                            ? "bg-accent-ink/10 ring-1 ring-accent-ink/30"
                            : "hover:bg-surface/70",
                        )}
                      >
                        <span
                          className={cn(
                            "w-7 shrink-0 select-none text-right font-mono text-[10px]",
                            isSelected
                              ? "font-bold text-accent-ink"
                              : "text-ink-muted/70 group-hover:text-ink-muted",
                          )}
                        >
                          {line.lineNumber}
                        </span>

                        <p
                          className={cn(
                            "flex-1",
                            line.type === "sceneHeading"
                              ? "sp-scene-heading !my-1"
                              : line.type === "character"
                                ? "sp-character !mt-2"
                                : line.type === "dialogue"
                                  ? "sp-dialogue !mb-1"
                                  : line.type === "parenthetical"
                                    ? "sp-parenthetical"
                                    : line.type === "transition"
                                      ? "sp-transition !my-1"
                                      : line.type === "shot"
                                        ? "sp-shot !my-1"
                                        : line.type === "heading1"
                                          ? "sp-heading-1 !my-1"
                                          : line.type === "heading2"
                                            ? "sp-heading-2 !my-1"
                                            : line.type === "heading3"
                                              ? "sp-heading-3 !my-1"
                                              : "sp-action !mb-1",
                          )}
                        >
                          {line.text}
                        </p>

                        {noteCount > 0 ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-accent-seal/15 px-1.5 py-0.5 font-sans text-[10px] font-medium text-accent-seal">
                            <MessageSquare className="h-2.5 w-2.5" />
                            {noteCount}
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Line-Referenced Notes Sidebar */}
        <aside
          className={cn(
            "shrink-0 flex-col border-l border-border-subtle bg-surface lg:flex lg:w-80 xl:w-96",
            mobileTab === "notes" ? "flex w-full border-l-0" : "hidden",
          )}
        >
          <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="h-4 w-4 text-accent-ink" />
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                Line Notes ({notes.length})
              </span>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={showResolved}
                onChange={(e) => setShowResolved(e.target.checked)}
                className="h-3 w-3 accent-accent-ink"
              />
              <span>Resolved</span>
            </label>
          </div>

          {/* Add Note Form with Line Number Reference */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!noteContent.trim() || !activeScene) return;
              addNoteMutation.mutate();
            }}
            className="border-b border-border-subtle bg-elevated/60 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-ink-secondary">
                Reference Line #
              </span>
              <input
                type="number"
                min={1}
                max={Math.max(1, lines.length)}
                value={selectedLineNumber}
                onChange={(e) =>
                  setSelectedLineNumber(Math.max(1, Number(e.target.value) || 1))
                }
                className="h-6 w-16 rounded-xs border border-border-strong bg-elevated px-2 text-center font-mono text-xs text-ink-primary"
              />
            </div>

            {selectedLine ? (
              <p className="mt-1.5 truncate rounded-xs border border-border-subtle bg-surface px-2 py-1 font-screenplay text-[11px] text-ink-muted">
                L{selectedLine.lineNumber}: {selectedLine.text}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-ink-muted">
                Click any line on the script to reference it.
              </p>
            )}

            <Textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={`Add a note for line ${selectedLineNumber}...`}
              className="mt-2 text-xs"
            />

            <div className="mt-2 flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={
                  addNoteMutation.isPending ||
                  !noteContent.trim() ||
                  !activeScene
                }
              >
                <Send className="h-3 w-3" />
                {addNoteMutation.isPending ? "Saving..." : "Add Line Note"}
              </Button>
            </div>
          </form>

          {/* Notes List */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {visibleNotes.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No notes for this scene yet. Click any line in the script and
                add a note above.
              </p>
            ) : (
              visibleNotes.map((note) => (
                <div
                  key={note.id}
                  className={cn(
                    "rounded-md border p-3 text-xs transition-colors",
                    note.resolved
                      ? "border-border-subtle/60 bg-elevated/40 opacity-70"
                      : "border-border-subtle bg-elevated",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => focusLine(note.lineNumber)}
                      className="rounded-xs bg-accent-ink/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent-ink hover:bg-accent-ink/20 cursor-pointer"
                    >
                      Line #{note.lineNumber}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          resolveNoteMutation.mutate({
                            noteId: note.id,
                            resolved: !note.resolved,
                          })
                        }
                        title={note.resolved ? "Reopen note" : "Mark resolved"}
                        className="text-ink-muted hover:text-accent-ink cursor-pointer"
                      >
                        {note.resolved ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-accent-ink" />
                        ) : (
                          <Circle className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {isOwner || currentUserId === note.authorId ? (
                        <button
                          type="button"
                          onClick={() => deleteNoteMutation.mutate(note.id)}
                          title="Delete note"
                          className="text-ink-muted hover:text-status-danger cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {note.lineExcerpt ? (
                    <p className="mt-1.5 truncate border-l-2 border-border-strong pl-2 font-screenplay text-[11px] text-ink-muted">
                      {note.lineExcerpt}
                    </p>
                  ) : null}

                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-ink-primary">
                    {note.content}
                  </p>

                  <p className="mt-2 text-[10px] text-ink-muted">
                    {note.authorName} •{" "}
                    {new Date(note.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
