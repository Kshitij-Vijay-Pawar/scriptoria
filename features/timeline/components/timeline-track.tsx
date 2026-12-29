"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, GripVertical, Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TimelineEvent } from "@/lib/db/schema";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";

export function TimelineTrack({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [draggedId, setDraggedId] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [storyDate, setStoryDate] = React.useState("");
  const [description, setDescription] = React.useState("");

  const { data: events, isLoading } = useQuery({
    queryKey: ["timeline", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/timeline`);
      if (!res.ok) throw new Error("Failed to load timeline");
      const body = (await res.json()) as { events: TimelineEvent[] };
      return body.events;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/timeline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, storyDate, description }),
      });
      if (!res.ok) throw new Error("Failed to create event");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["timeline", projectId] });
      setTitle("");
      setStoryDate("");
      setDescription("");
      setOpen(false);
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (orderedEventIds: string[]) => {
      await fetch(`/api/projects/${projectId}/timeline`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedEventIds }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["timeline", projectId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (eventId: string) => {
      await fetch(`/api/projects/${projectId}/timeline/${eventId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["timeline", projectId] });
    },
  });

  function handleDrop(targetId: string) {
    if (!draggedId || draggedId === targetId || !events) return;
    const ids = events.map((e) => e.id);
    const from = ids.indexOf(draggedId);
    const to = ids.indexOf(targetId);
    if (from === -1 || to === -1) return;
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    setDraggedId(null);
    reorderMutation.mutate(next);
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">Story Timeline</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Drag and drop beats to organize your chronological story arc.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Beat
        </Button>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : !events || events.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-5 w-5" />}
            title="No timeline beats yet"
            description="Plot major story events and link them directly to screenplay scenes."
          />
        ) : (
          <div className="space-y-3">
            {events.map((ev, index) => (
              <div
                key={ev.id}
                draggable
                onDragStart={() => setDraggedId(ev.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(ev.id)}
                className="flex items-start justify-between gap-4 rounded-lg border border-border-subtle bg-elevated p-4"
              >
                <div className="flex items-start gap-3">
                  <GripVertical className="mt-1 h-4 w-4 shrink-0 text-ink-muted cursor-grab" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="ink">#{index + 1}</Badge>
                      {ev.storyDate ? <Badge>{ev.storyDate}</Badge> : null}
                      <h3 className="font-serif text-lg text-ink-primary">
                        {ev.title}
                      </h3>
                    </div>
                    {ev.description ? (
                      <p className="mt-1 text-xs text-ink-secondary">
                        {ev.description}
                      </p>
                    ) : null}
                    {ev.linkedSceneId ? (
                      <Link
                        href={`/studio/${projectId}/write?sceneId=${ev.linkedSceneId}`}
                        className="mt-2 inline-flex items-center gap-1 text-xs text-accent-ink hover:underline"
                      >
                        Open linked scene
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    ) : null}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteMutation.mutate(ev.id)}
                  aria-label="Delete timeline event"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Timeline Beat</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Title</label>
              <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="The Final Screening" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Story Date / Time</label>
              <Input value={storyDate} onChange={(e) => setStoryDate(e.target.value)} placeholder="Day 1 - Midnight" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Description</label>
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending}>Add Beat</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
