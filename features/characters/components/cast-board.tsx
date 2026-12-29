"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Trash2, Users } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CharacterWithScenes } from "@/lib/story-bible/character.service";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";

export function CastBoard({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<CharacterWithScenes | null>(null);

  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState<"protagonist" | "antagonist" | "supporting" | "minor">("supporting");
  const [age, setAge] = React.useState("");
  const [logline, setLogline] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [arc, setArc] = React.useState("");
  const [voiceNotes, setVoiceNotes] = React.useState("");

  const { data: characters, isLoading } = useQuery({
    queryKey: ["characters", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/characters`);
      if (!res.ok) throw new Error("Failed to load characters");
      const body = (await res.json()) as { characters: CharacterWithScenes[] };
      return body.characters;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/characters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, role, age, logline, bio, arc, voiceNotes }),
      });
      if (!res.ok) throw new Error("Failed to create character");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["characters", projectId] });
      setName("");
      setAge("");
      setLogline("");
      setBio("");
      setArc("");
      setVoiceNotes("");
      setCreateOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (characterId: string) => {
      const res = await fetch(
        `/api/projects/${projectId}/characters/${characterId}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Failed to delete character");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["characters", projectId] });
      setSelected(null);
    },
  });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">Cast Board</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Characters automatically link to scenes when named in Character blocks.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Character
        </Button>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : !characters || characters.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No characters yet"
            description="Create your protagonist and supporting cast to track arcs, voice notes, and scene appearances."
            action={
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Character
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {characters.map((char) => (
              <button
                key={char.id}
                type="button"
                onClick={() => setSelected(char)}
                className="flex flex-col justify-between rounded-lg border border-border-subtle bg-elevated p-5 text-left transition-colors hover:border-border-strong cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={char.role === "protagonist" ? "ink" : "default"}>
                      {char.role}
                    </Badge>
                    <span className="text-xs text-ink-muted">
                      {char.linkedScenes.length}{" "}
                      {char.linkedScenes.length === 1 ? "scene" : "scenes"}
                    </span>
                  </div>
                  <h3 className="mt-3 font-serif text-xl text-ink-primary">
                    {char.name}
                  </h3>
                  {char.logline ? (
                    <p className="mt-1.5 line-clamp-2 text-xs text-ink-secondary">
                      {char.logline}
                    </p>
                  ) : null}
                </div>
                {char.arc ? (
                  <p className="mt-4 line-clamp-1 border-t border-border-subtle pt-3 text-[11px] text-ink-muted">
                    Arc: {char.arc}
                  </p>
                ) : null}
              </button>
            ))}
          </div>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Character</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-ink-secondary">Name</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="ARJUN" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-ink-secondary">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as typeof role)}
                  className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm text-ink-primary"
                >
                  <option value="protagonist">Protagonist</option>
                  <option value="antagonist">Antagonist</option>
                  <option value="supporting">Supporting</option>
                  <option value="minor">Minor</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-ink-secondary">Age</label>
                <Input value={age} onChange={(e) => setAge(e.target.value)} placeholder="60s" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-ink-secondary">One-line summary</label>
                <Input value={logline} onChange={(e) => setLogline(e.target.value)} placeholder="Aging 35mm projectionist" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Character Arc</label>
              <Textarea rows={2} value={arc} onChange={(e) => setArc(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Voice &amp; Dialogue Notes</label>
              <Textarea rows={2} value={voiceNotes} onChange={(e) => setVoiceNotes(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Saving..." : "Create Character"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Drawer open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DrawerContent side="right">
          {selected ? (
            <div className="flex h-full flex-col">
              <div className="flex items-center gap-2">
                <Badge variant="ink">{selected.role}</Badge>
                {selected.age ? <Badge>{selected.age}</Badge> : null}
              </div>
              <DrawerTitle className="mt-2">{selected.name}</DrawerTitle>
              {selected.logline ? (
                <DrawerDescription>{selected.logline}</DrawerDescription>
              ) : null}

              <div className="mt-5 flex-1 space-y-4 overflow-y-auto text-sm">
                {selected.arc ? (
                  <div>
                    <h4 className="text-xs font-medium uppercase tracking-wider text-ink-muted">Arc</h4>
                    <p className="mt-1 text-ink-secondary">{selected.arc}</p>
                  </div>
                ) : null}
                {selected.voiceNotes ? (
                  <div>
                    <h4 className="text-xs font-medium uppercase tracking-wider text-ink-muted">Voice Notes</h4>
                    <p className="mt-1 text-ink-secondary">{selected.voiceNotes}</p>
                  </div>
                ) : null}
                <div>
                  <h4 className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Linked Scenes ({selected.linkedScenes.length})
                  </h4>
                  {selected.linkedScenes.length === 0 ? (
                    <p className="mt-1 text-xs text-ink-muted">
                      Not yet referenced in any scene.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {selected.linkedScenes.map((scene) => (
                        <Link
                          key={scene.id}
                          href={`/studio/${projectId}/write?sceneId=${scene.id}`}
                          className="flex items-center justify-between rounded-md border border-border-subtle bg-surface px-3 py-2 text-xs text-ink-primary hover:border-border-strong"
                        >
                          <span className="truncate">{scene.heading}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-border-subtle pt-4">
                <Button
                  variant="danger"
                  size="sm"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(selected.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Character
                </Button>
              </div>
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
