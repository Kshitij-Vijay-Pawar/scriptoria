"use client";

import * as React from "react";
import { GitFork, Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CharacterRelationship } from "@/lib/db/schema";
import type { CharacterWithScenes } from "@/lib/story-bible/character.service";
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
  Textarea,
} from "@/components/ui";

export function RelationshipMatrix({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [characterAId, setCharacterAId] = React.useState("");
  const [characterBId, setCharacterBId] = React.useState("");
  const [relationshipType, setRelationshipType] = React.useState<
    "ally" | "rival" | "family" | "romantic" | "mentor" | "other"
  >("ally");
  const [description, setDescription] = React.useState("");

  const { data: characters } = useQuery({
    queryKey: ["characters", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/characters`);
      if (!res.ok) throw new Error("Failed to load characters");
      const body = (await res.json()) as { characters: CharacterWithScenes[] };
      return body.characters;
    },
  });

  const { data: relationships, isLoading } = useQuery({
    queryKey: ["relationships", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/relationships`);
      if (!res.ok) throw new Error("Failed to load relationships");
      const body = (await res.json()) as {
        relationships: CharacterRelationship[];
      };
      return body.relationships;
    },
  });

  const charNameMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const c of characters ?? []) {
      map.set(c.id, c.name);
    }
    return map;
  }, [characters]);

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/relationships`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterAId,
          characterBId,
          relationshipType,
          description,
        }),
      });
      if (!res.ok) throw new Error("Failed to create relationship");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["relationships", projectId],
      });
      setDescription("");
      setOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/projects/${projectId}/relationships/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["relationships", projectId],
      });
    },
  });

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">
            Character Relationships
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Map alliances, rivalries, family ties, and evolving character dynamics.
          </p>
        </div>
        <Button
          onClick={() => setOpen(true)}
          disabled={!characters || characters.length < 2}
        >
          <Plus className="h-4 w-4" />
          Add Relationship
        </Button>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : !relationships || relationships.length === 0 ? (
          <EmptyState
            icon={<GitFork className="h-5 w-5" />}
            title="No relationships mapped yet"
            description={
              !characters || characters.length < 2
                ? "Add at least two characters on the Cast Board first."
                : "Connect characters to track emotional stakes and story dynamics."
            }
          />
        ) : (
          <div className="space-y-3">
            {relationships.map((rel) => (
              <div
                key={rel.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-border-subtle bg-elevated p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg text-ink-primary">
                      {charNameMap.get(rel.characterAId) ?? "Character A"}
                    </span>
                    <Badge variant="seal">{rel.relationshipType}</Badge>
                    <span className="font-serif text-lg text-ink-primary">
                      {charNameMap.get(rel.characterBId) ?? "Character B"}
                    </span>
                  </div>
                  {rel.description ? (
                    <p className="mt-1.5 text-xs text-ink-secondary">
                      {rel.description}
                    </p>
                  ) : null}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteMutation.mutate(rel.id)}
                  aria-label="Delete relationship"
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
            <DialogTitle>New Relationship</DialogTitle>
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
                <label className="mb-1 block text-xs text-ink-secondary">Character A</label>
                <select
                  required
                  value={characterAId}
                  onChange={(e) => setCharacterAId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm"
                >
                  <option value="">Select...</option>
                  {(characters ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-ink-secondary">Character B</label>
                <select
                  required
                  value={characterBId}
                  onChange={(e) => setCharacterBId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm"
                >
                  <option value="">Select...</option>
                  {(characters ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Type</label>
              <select
                value={relationshipType}
                onChange={(e) =>
                  setRelationshipType(e.target.value as typeof relationshipType)
                }
                className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm"
              >
                <option value="ally">Ally</option>
                <option value="rival">Rival</option>
                <option value="family">Family</option>
                <option value="romantic">Romantic</option>
                <option value="mentor">Mentor</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">Dynamic / Notes</label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
