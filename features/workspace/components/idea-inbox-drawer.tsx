"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, CheckCircle2, Lightbulb, Plus, Trash2 } from "lucide-react";
import type { IdeaInboxItem } from "@/lib/db/schema";
import {
  Badge,
  Button,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  Input,
  Textarea,
} from "@/components/ui";

export interface IdeaInboxDrawerProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function IdeaInboxDrawer({
  projectId,
  open,
  onOpenChange,
}: IdeaInboxDrawerProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");
  const [tagsRaw, setTagsRaw] = React.useState("");

  const { data: ideas = [], isLoading } = useQuery({
    queryKey: ["idea-inbox", projectId],
    enabled: open,
    queryFn: async (): Promise<IdeaInboxItem[]> => {
      const res = await fetch(`/api/projects/${projectId}/ideas`);
      if (!res.ok) return [];
      const body = (await res.json()) as { ideas: IdeaInboxItem[] };
      return body.ideas;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const tags = tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch(`/api/projects/${projectId}/ideas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), content, tags }),
      });
      if (!res.ok) throw new Error("Failed to save idea");
      return res.json();
    },
    onSuccess: () => {
      setTitle("");
      setContent("");
      setTagsRaw("");
      void queryClient.invalidateQueries({ queryKey: ["idea-inbox", projectId] });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      ideaId,
      status,
    }: {
      ideaId: string;
      status: "inbox" | "promoted" | "archived";
    }) => {
      await fetch(`/api/projects/${projectId}/ideas/${ideaId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["idea-inbox", projectId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (ideaId: string) => {
      await fetch(`/api/projects/${projectId}/ideas/${ideaId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["idea-inbox", projectId] });
    },
  });

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="w-full max-w-md">
        <div className="mb-4">
          <DrawerTitle className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-accent-seal" />
            <span>Quick Notes & Idea Inbox</span>
          </DrawerTitle>
          <DrawerDescription>
            Capture fleeting story sparks without leaving the screenplay editor.
          </DrawerDescription>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              createMutation.mutate();
            }}
            className="space-y-2.5 rounded-lg border border-border-subtle bg-surface p-3"
          >
            <Input
              placeholder="Idea headline..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <Textarea
              rows={3}
              placeholder="Dialogue spark, twist, or scene beat..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <Input
              placeholder="Tags (comma separated, e.g. act-2, twist)"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              disabled={createMutation.isPending || !title.trim()}
              className="w-full"
            >
              <Plus className="h-3.5 w-3.5" />
              {createMutation.isPending ? "Saving..." : "Capture Idea"}
            </Button>
          </form>

          <div className="space-y-2">
            {isLoading ? (
              <p className="text-xs text-ink-muted">Loading ideas...</p>
            ) : ideas.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                No captured ideas yet. Press Ctrl+Shift+I anytime to jot one down.
              </p>
            ) : (
              ideas.map((idea) => (
                <div
                  key={idea.id}
                  className="rounded-md border border-border-subtle bg-elevated p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-medium text-ink-primary">
                      {idea.title}
                    </h4>
                    <Badge>{idea.status}</Badge>
                  </div>
                  {idea.content ? (
                    <p className="mt-1 whitespace-pre-wrap text-xs text-ink-secondary">
                      {idea.content}
                    </p>
                  ) : null}
                  {idea.tags.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {idea.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-surface px-2 py-0.5 text-[10px] text-ink-muted"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-2.5 flex items-center gap-1.5 border-t border-border-subtle pt-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        updateStatusMutation.mutate({
                          ideaId: idea.id,
                          status: "promoted",
                        })
                      }
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Promote
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        updateStatusMutation.mutate({
                          ideaId: idea.id,
                          status: "archived",
                        })
                      }
                    >
                      <Archive className="h-3 w-3" />
                      Archive
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(idea.id)}
                      aria-label="Delete idea"
                      className="ml-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-status-danger" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
