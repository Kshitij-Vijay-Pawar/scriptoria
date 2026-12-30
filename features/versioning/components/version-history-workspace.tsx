"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  GitCommitHorizontal,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";
import { Badge, Button, Input, Textarea } from "@/components/ui";
import type { ScriptCommit } from "@/lib/db/schema/script-commits";
import type { ContinuityReport } from "@/lib/story/continuity-engine";
import { useEditorStore } from "@/stores/use-editor-store";
import { useAiStatus } from "@/features/ai/hooks/use-ai-status";

interface AiLoophole {
  id: string;
  title: string;
  severity: "high" | "medium" | "low";
  category: string;
  description: string;
  suggestion: string;
  sceneHeading?: string;
}

interface ContinuityCheckResponse {
  report: ContinuityReport;
  aiLoopholes: AiLoophole[];
  aiPowered: boolean;
  aiNote?: string;
}

export function VersionHistoryWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const { aiConfigured } = useAiStatus();
  const continuityRunMode = useEditorStore((s) => s.continuityRunMode);
  const setContinuityRunMode = useEditorStore((s) => s.setContinuityRunMode);

  const [message, setMessage] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [lastCheckResult, setLastCheckResult] =
    React.useState<ContinuityCheckResponse | null>(null);
  const [justCommitted, setJustCommitted] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("scriptoria-continuity-mode");
      if (saved === "auto" || saved === "manual") {
        setContinuityRunMode(saved);
      }
    } catch {
      // ignore
    }
  }, [setContinuityRunMode]);

  const { data, isLoading } = useQuery({
    queryKey: ["script-commits", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/commits`);
      if (!res.ok) throw new Error("Failed to load commit history");
      return (await res.json()) as { commits: ScriptCommit[] };
    },
  });

  const continuityCheckMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/continuity`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to run AI continuity check");
      return (await res.json()) as ContinuityCheckResponse;
    },
    onSuccess: (result) => {
      setLastCheckResult(result);
      void queryClient.invalidateQueries({
        queryKey: ["continuity-report", projectId],
      });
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
      setJustCommitted(true);
      if (aiConfigured && continuityRunMode === "auto") {
        continuityCheckMutation.mutate();
      }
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
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Single-Branch Script Versioning
          </p>
          <h1 className="font-serif text-3xl text-ink-primary">
            Version History
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Push immutable snapshots of your screenplay and optionally run AI
            continuity &amp; loophole checks on every commit.
          </p>
        </div>
        {aiConfigured ? (
          <Link
            href="/settings/ai"
            className="text-xs text-ink-secondary hover:text-accent-ink hover:underline"
          >
            AI Check on Commit:{" "}
            <strong className="text-ink-primary">
              {continuityRunMode === "auto" ? "Automatic" : "Manual"}
            </strong>{" "}
            (Change in AI Settings)
          </Link>
        ) : null}
      </div>

      <div className="space-y-3 rounded-lg border border-border-subtle bg-elevated p-5">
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
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={!message.trim() || pushMutation.isPending}
            onClick={() => pushMutation.mutate()}
          >
            <GitCommitHorizontal className="h-4 w-4" />
            <span>{pushMutation.isPending ? "Pushing..." : "Push Commit"}</span>
          </Button>

          {aiConfigured && justCommitted && continuityRunMode === "manual" ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={continuityCheckMutation.isPending}
              onClick={() => continuityCheckMutation.mutate()}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {continuityCheckMutation.isPending
                  ? "Scanning loopholes..."
                  : "Run AI Loophole Check"}
              </span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Live AI Continuity & Loophole Scan Results */}
      {continuityCheckMutation.isPending ? (
        <div className="rounded-lg border border-accent-ink/30 bg-elevated p-4 text-xs text-ink-secondary">
          Running AI loophole &amp; continuity check on your latest commit...
        </div>
      ) : lastCheckResult ? (
        <div className="space-y-3 rounded-lg border border-border-subtle bg-elevated p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-ink" />
              <h2 className="text-sm font-medium text-ink-primary">
                Commit Loophole &amp; Continuity Check (
                {lastCheckResult.aiLoopholes.length +
                  lastCheckResult.report.issues.length}{" "}
                findings)
              </h2>
            </div>
            <Link
              href={`/studio/${projectId}/continuity`}
              className="text-xs font-medium text-accent-ink hover:underline"
            >
              Open Full Continuity Dashboard →
            </Link>
          </div>

          {lastCheckResult.aiNote ? (
            <p className="text-xs text-ink-muted">{lastCheckResult.aiNote}</p>
          ) : null}

          {lastCheckResult.aiLoopholes.length === 0 &&
          lastCheckResult.report.issues.length === 0 ? (
            <p className="text-xs text-status-success">
              No plot loopholes or continuity issues found in this commit!
            </p>
          ) : (
            <div className="space-y-2">
              {lastCheckResult.aiLoopholes.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="rounded-md border border-border-subtle bg-surface p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium text-ink-primary">
                      <ShieldAlert className="h-3.5 w-3.5 text-accent-seal" />
                      {item.title}
                    </span>
                    <Badge variant={item.severity === "high" ? "danger" : "default"}>
                      {item.severity}
                    </Badge>
                  </div>
                  <p className="text-ink-secondary">{item.description}</p>
                  <p className="text-accent-ink">Fix suggestion: {item.suggestion}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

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
