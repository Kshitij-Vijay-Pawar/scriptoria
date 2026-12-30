"use client";

import * as React from "react";
import { Brain, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MemoryEntry } from "@/lib/db/schema";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui";

export function MemoryWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = React.useState(false);
  const [memoryType, setMemoryType] = React.useState<
    "canonical" | "character" | "scene" | "decision"
  >("canonical");
  const [content, setContent] = React.useState("");
  const [editingItem, setEditingItem] = React.useState<MemoryEntry | null>(null);
  const [editType, setEditType] = React.useState<
    "canonical" | "character" | "scene" | "decision"
  >("canonical");
  const [editContent, setEditContent] = React.useState("");

  const { data: suggested, isLoading: loadingSuggested } = useQuery({
    queryKey: ["memories", projectId, "suggested"],
    queryFn: async () => {
      const res = await fetch(
        `/api/projects/${projectId}/memory?status=suggested`,
      );
      if (!res.ok) throw new Error("Failed to load suggested memories");
      const body = (await res.json()) as { memories: MemoryEntry[] };
      return body.memories;
    },
  });

  const { data: approved, isLoading: loadingApproved } = useQuery({
    queryKey: ["memories", projectId, "approved"],
    queryFn: async () => {
      const res = await fetch(
        `/api/projects/${projectId}/memory?status=approved`,
      );
      if (!res.ok) throw new Error("Failed to load approved memories");
      const body = (await res.json()) as { memories: MemoryEntry[] };
      return body.memories;
    },
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryType, content }),
      });
      if (!res.ok) throw new Error("Failed to add canonical fact");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["memories", projectId] });
      setContent("");
      setAddOpen(false);
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async ({
      memoryId,
      status,
    }: {
      memoryId: string;
      status: "approved" | "rejected";
    }) => {
      const res = await fetch(
        `/api/projects/${projectId}/memory/${memoryId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      if (!res.ok) throw new Error("Failed to update memory");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["memories", projectId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (memoryId: string) => {
      await fetch(`/api/projects/${projectId}/memory/${memoryId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["memories", projectId] });
    },
  });

  const editMutation = useMutation({
    mutationFn: async () => {
      if (!editingItem) return;
      const res = await fetch(
        `/api/projects/${projectId}/memory/${editingItem.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            memoryType: editType,
            content: editContent,
          }),
        },
      );
      if (!res.ok) throw new Error("Failed to update canonical fact");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["memories", projectId] });
      setEditingItem(null);
      setEditContent("");
    },
  });

  function openEditDialog(item: MemoryEntry) {
    setEditingItem(item);
    const validTypes = ["canonical", "character", "scene", "decision"] as const;
    setEditType(
      validTypes.includes(item.memoryType as (typeof validTypes)[number])
        ? (item.memoryType as (typeof validTypes)[number])
        : "canonical",
    );
    setEditContent(item.content);
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">
            Persistent AI Memory
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Copilot reads all approved facts here before every task to
            understand your project goal, and can automatically update them when
            your goal changes. Strictly isolated to this project.
          </p>
        </div>

        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Canonical Fact
        </Button>
      </div>

      <Tabs defaultValue="approved" className="mt-6">
        <TabsList>
          <TabsTrigger value="approved">
            Canonical Facts ({approved?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="suggested">
            Review Queue ({suggested?.length ?? 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="approved">
          {loadingApproved ? (
            <Skeleton className="h-32 w-full" />
          ) : !approved || approved.length === 0 ? (
            <EmptyState
              icon={<Brain className="h-5 w-5" />}
              title="No canonical facts yet"
              description="Add world rules, character truths, or approve AI suggestions so Copilot stays consistent."
            />
          ) : (
            <div className="space-y-3">
              {approved.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 rounded-lg border border-border-subtle bg-elevated p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="success">{item.memoryType}</Badge>
                      <span className="text-[11px] text-ink-muted">
                        Approved
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink-primary">
                      {item.content}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditDialog(item)}
                      aria-label="Edit memory"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(item.id)}
                      aria-label="Delete memory"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="suggested">
          {loadingSuggested ? (
            <Skeleton className="h-32 w-full" />
          ) : !suggested || suggested.length === 0 ? (
            <EmptyState
              icon={<Brain className="h-5 w-5" />}
              title="Review queue is empty"
              description="AI-extracted facts from Copilot sessions will appear here for your approval."
            />
          ) : (
            <div className="space-y-3">
              {suggested.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-status-warning/30 bg-elevated p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="warning">suggested</Badge>
                      <Badge>{item.memoryType}</Badge>
                    </div>
                    {item.confidence != null ? (
                      <span className="text-[11px] text-ink-muted">
                        {Math.round(item.confidence * 100)}% confidence
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm text-ink-primary">
                    {item.content}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        reviewMutation.mutate({
                          memoryId: item.id,
                          status: "approved",
                        })
                      }
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        reviewMutation.mutate({
                          memoryId: item.id,
                          status: "rejected",
                        })
                      }
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Canonical Story Fact</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Memory Category
              </label>
              <select
                value={memoryType}
                onChange={(e) =>
                  setMemoryType(e.target.value as typeof memoryType)
                }
                className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm"
              >
                <option value="canonical">Canonical World Rule</option>
                <option value="character">Character Fact</option>
                <option value="scene">Scene Fact</option>
                <option value="decision">Creative Decision</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Canonical Fact
              </label>
              <Textarea
                required
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="The Roxy Theater was built in 1948 and has only one working 35mm projector."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={addMutation.isPending}>
                Save Canonical Fact
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Canonical Story Fact</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Memory Category
              </label>
              <select
                value={editType}
                onChange={(e) =>
                  setEditType(e.target.value as typeof editType)
                }
                className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm"
              >
                <option value="canonical">Canonical World Rule</option>
                <option value="character">Character Fact</option>
                <option value="scene">Scene Fact</option>
                <option value="decision">Creative Decision</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Canonical Fact
              </label>
              <Textarea
                required
                rows={3}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditingItem(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editMutation.isPending}>
                Update Fact
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
