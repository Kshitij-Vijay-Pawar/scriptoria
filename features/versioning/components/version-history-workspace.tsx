"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GitCommitHorizontal, RotateCcw, Upload } from "lucide-react";
import { Badge, Button, Input, Textarea } from "@/components/ui";
import type { ScriptCommit } from "@/lib/db/schema/script-commits";

export function VersionHistoryWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = React.useState("");
  const [description, setDescription] = React.useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["script-commits", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/commits`);
      if (!res.ok) throw new Error("Failed to load commit history");
      return (await res.json()) as { commits: ScriptCommit[] };
    },
  });

  const pushMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/commits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, description }),
      });
      if (!res.ok) throw new Error("Failed to push commit");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["script-commits", projectId] });
      setMessage("");
      setDescription("");
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (commitId: string) => {
      const res = await fetch(
        `/api/projects/${projectId}/commits/${commitId}/restore`,
        { method: "POST" },
      );
      if (!res.ok) throw new Error("Failed to restore commit");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["script-commits", projectId] });
    },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-border-subtle pb-4">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          Single-Branch Script Versioning
        </p>
        <h1 className="font-serif text-3xl text-ink-primary">
          Version History
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Push immutable snapshots of your screenplay with a required commit message and optional description, and roll back safely to any older version.
        </p>
      </div>

      <div className="rounded-lg border border-border-subtle bg-elevated p-5 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <Upload className="h-4 w-4 text-accent-ink" />
          <span>Push Changes (Default Branch)</span>
        </h2>
        <div>
          <label className="mb-1 block text-xs text-ink-secondary">
            Commit Message (required)
          </label>
          <Input
            placeholder="e.g. Tighten Act 2 harbor confrontation"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-ink-secondary">
            Description (optional)
          </label>
          <Textarea
            rows={2}
            placeholder="Notes on pacing, dialogue changes, or character beats..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <Button
          size="sm"
          disabled={!message.trim() || pushMutation.isPending}
          onClick={() => pushMutation.mutate()}
        >
          <GitCommitHorizontal className="h-4 w-4" />
          <span>{pushMutation.isPending ? "Pushing..." : "Push Commit"}</span>
        </Button>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-medium text-ink-primary">
          Commit Timeline ({data?.commits.length ?? 0})
        </h2>
        {isLoading ? (
          <p className="text-sm text-ink-muted">Loading commits...</p>
        ) : (data?.commits ?? []).length === 0 ? (
          <div className="rounded-lg border border-border-subtle bg-elevated p-6 text-sm text-ink-muted">
            No commits pushed yet. Push your first snapshot above.
          </div>
        ) : (
          (data?.commits ?? []).map((commit) => (
            <div
              key={commit.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-border-subtle bg-elevated p-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="ink">v{commit.commitNumber}</Badge>
                  {commit.isRestoreCommit ? <Badge>Restore</Badge> : null}
                  <h3 className="text-sm font-medium text-ink-primary">
                    {commit.message}
                  </h3>
                </div>
                {commit.description ? (
                  <p className="text-xs text-ink-secondary">
                    {commit.description}
                  </p>
                ) : null}
                <p className="text-[11px] text-ink-muted">
                  {commit.statsJson.sceneCount} scene(s) ·{" "}
                  {new Date(commit.createdAt).toLocaleString()}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={restoreMutation.isPending}
                onClick={() => restoreMutation.mutate(commit.id)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore this version</span>
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
