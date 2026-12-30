"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Input, Textarea } from "@/components/ui";
import type { WorldEntry, WorldEntryCategory } from "@/lib/db/schema/trackers";

const WORLD_CATEGORIES: Array<{ value: WorldEntryCategory; label: string }> = [
  { value: "village_city", label: "Village / City Structure" },
  { value: "political_system", label: "Political System" },
  { value: "educational_system", label: "Educational System" },
  { value: "law_enforcement", label: "Law Enforcement" },
  { value: "family_histories", label: "Family Histories" },
  { value: "historical_events", label: "Historical Events" },
  { value: "cultural_details", label: "Cultural Details" },
  { value: "organizations", label: "Organizations" },
  { value: "fictional_geography", label: "Fictional Geography" },
];

export function WorldBuildingStudio({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = React.useState<
    WorldEntryCategory | "all"
  >("all");
  const [category, setCategory] =
    React.useState<WorldEntryCategory>("village_city");
  const [title, setTitle] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [details, setDetails] = React.useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["world-entries", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/world`);
      if (!res.ok) throw new Error("Failed to load world entries");
      return (await res.json()) as { entries: WorldEntry[] };
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/world`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, title, summary, details }),
      });
      if (!res.ok) throw new Error("Failed to create world entry");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["world-entries", projectId] });
      setTitle("");
      setSummary("");
      setDetails("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (entryId: string) => {
      const res = await fetch(`/api/projects/${projectId}/world/${entryId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete world entry");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["world-entries", projectId] });
    },
  });

  const entries = (data?.entries ?? []).filter(
    (e) => selectedCategory === "all" || e.category === selectedCategory,
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-border-subtle pb-4">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          Story Bible Expansion
        </p>
        <h1 className="font-serif text-3xl text-ink-primary">
          World-Building Studio
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Document your story&apos;s civic structures, politics, institutions, family histories, culture, and geography.
        </p>
      </div>

      <div className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <Globe className="h-4 w-4 text-accent-ink" />
          <span>New World Entry</span>
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <select
            className="rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink-primary"
            value={category}
            onChange={(e) => setCategory(e.target.value as WorldEntryCategory)}
          >
            {WORLD_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <Input
            placeholder="Entry title (e.g. Harbor Ward Council)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <Input
          placeholder="One-line summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
        <Textarea
          rows={3}
          placeholder="Detailed lore, rules, institutions, or historical context..."
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />
        <Button
          size="sm"
          disabled={!title.trim() || createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add World Entry</span>
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant={selectedCategory === "all" ? "primary" : "secondary"}
          onClick={() => setSelectedCategory("all")}
        >
          All
        </Button>
        {WORLD_CATEGORIES.map((c) => (
          <Button
            key={c.value}
            size="sm"
            variant={selectedCategory === c.value ? "primary" : "secondary"}
            onClick={() => setSelectedCategory(c.value)}
          >
            {c.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-ink-muted">Loading world entries...</p>
      ) : entries.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-elevated p-6 text-sm text-ink-muted">
          No world entries in this section yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge>
                    {WORLD_CATEGORIES.find((c) => c.value === entry.category)?.label ??
                      entry.category}
                  </Badge>
                  <h3 className="mt-1 font-medium text-ink-primary">{entry.title}</h3>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete world entry"
                  onClick={() => deleteMutation.mutate(entry.id)}
                >
                  <Trash2 className="h-4 w-4 text-ink-muted" />
                </Button>
              </div>
              {entry.summary ? (
                <p className="text-xs font-medium text-ink-secondary">{entry.summary}</p>
              ) : null}
              {entry.details ? (
                <p className="text-xs text-ink-muted whitespace-pre-wrap">{entry.details}</p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
