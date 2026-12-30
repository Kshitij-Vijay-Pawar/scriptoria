"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Download, RefreshCw, ShieldAlert } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import type { ContinuityReport } from "@/lib/story/continuity-engine";

export function ContinuityDashboard({ projectId }: { projectId: string }) {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["continuity-report", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/continuity`);
      if (!res.ok) throw new Error("Failed to load continuity report");
      return (await res.json()) as {
        projectTitle: string;
        report: ContinuityReport;
        markdown: string;
      };
    },
  });

  function handleExportMarkdown() {
    if (!data) return;
    const blob = new Blob([data.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data.projectTitle.toLowerCase().replace(/\s+/g, "-")}-continuity-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Read-Only Diagnostics
          </p>
          <h1 className="font-serif text-3xl text-ink-primary">
            Continuity Dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Detects secret leaks, unresolved subplots, orphaned foreshadowing, weak character motivations, and pacing gaps.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Re-scan</span>
          </Button>
          <Button
            size="sm"
            onClick={handleExportMarkdown}
            disabled={!data}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Report</span>
          </Button>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="rounded-lg border border-border-subtle bg-elevated p-8 text-sm text-ink-muted">
          Running continuity diagnostics...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-border-subtle bg-elevated p-4">
              <p className="text-xs text-ink-muted">High Severity</p>
              <p className="mt-1 font-serif text-2xl text-red-700">
                {data.report.bySeverity.high}
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-elevated p-4">
              <p className="text-xs text-ink-muted">Medium Severity</p>
              <p className="mt-1 font-serif text-2xl text-amber-700">
                {data.report.bySeverity.medium}
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-elevated p-4">
              <p className="text-xs text-ink-muted">Low Severity</p>
              <p className="mt-1 font-serif text-2xl text-ink-primary">
                {data.report.bySeverity.low}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {data.report.issues.length === 0 ? (
              <div className="rounded-lg border border-border-subtle bg-elevated p-6 text-sm text-ink-secondary">
                No continuity issues detected. Your screenplay is clean!
              </div>
            ) : (
              data.report.issues.map((issue) => (
                <div
                  key={issue.id}
                  className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-accent-seal" />
                      <h2 className="text-sm font-medium text-ink-primary">
                        {issue.title}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{issue.category.replaceAll("_", " ")}</Badge>
                      <Badge variant={issue.severity === "high" ? "ink" : "default"}>
                        {issue.severity}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-xs text-ink-secondary">{issue.description}</p>
                  <p className="text-xs text-accent-ink">Suggestion: {issue.suggestion}</p>
                  {issue.sceneHeading ? (
                    <Link
                      href={`/studio/${projectId}/write`}
                      className="inline-block text-xs underline text-ink-muted hover:text-ink-primary"
                    >
                      Scene: {issue.sceneHeading}
                    </Link>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
