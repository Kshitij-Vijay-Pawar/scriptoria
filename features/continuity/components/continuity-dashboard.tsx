"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Download, Lightbulb, ShieldAlert, Sparkles } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { useEditorStore } from "@/stores/use-editor-store";

type FindingBucket = "high" | "medium" | "low" | "proposal";

interface AiFindingItem {
  id: string;
  title: string;
  severity: FindingBucket;
  category: string;
  description: string;
  suggestion: string;
  sceneHeading?: string;
}

const SECTIONS: Array<{
  key: FindingBucket;
  label: string;
  emptyText: string;
  countClass: string;
}> = [
  {
    key: "high",
    label: "High Severity",
    emptyText: "No high-severity loopholes found.",
    countClass: "text-red-700",
  },
  {
    key: "medium",
    label: "Medium Severity",
    emptyText: "No medium-severity issues found.",
    countClass: "text-amber-700",
  },
  {
    key: "low",
    label: "Low Severity",
    emptyText: "No low-severity notes found.",
    countClass: "text-ink-primary",
  },
  {
    key: "proposal",
    label: "Story Proposals",
    emptyText: "No story improvement proposals generated yet.",
    countClass: "text-accent-ink",
  },
];

function buildMarkdownReport(
  projectTitle: string,
  items: AiFindingItem[],
): string {
  const lines: string[] = [
    `# Continuity & Story Report — ${projectTitle}`,
    "",
  ];
  for (const section of SECTIONS) {
    const group = items.filter((item) => item.severity === section.key);
    lines.push(`## ${section.label} (${group.length})`, "");
    if (group.length === 0) {
      lines.push(`_${section.emptyText}_`, "");
      continue;
    }
    for (const item of group) {
      lines.push(`### ${item.title}`);
      lines.push(`- **Category:** ${item.category.replaceAll("_", " ")}`);
      if (item.sceneHeading) {
        lines.push(`- **Scene:** ${item.sceneHeading}`);
      }
      lines.push(`- **Details:** ${item.description}`);
      lines.push(`- **Suggestion:** ${item.suggestion}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

export function ContinuityDashboard({ projectId }: { projectId: string }) {
  const continuityRunMode = useEditorStore((s) => s.continuityRunMode);
  const setContinuityRunMode = useEditorStore((s) => s.setContinuityRunMode);
  const [findings, setFindings] = React.useState<AiFindingItem[]>([]);
  const [aiNote, setAiNote] = React.useState<string | null>(null);
  const [hasRun, setHasRun] = React.useState(false);
  const [activeFilter, setActiveFilter] = React.useState<FindingBucket | "all">(
    "all",
  );

  const storageKey = `scriptoria-continuity-ai-${projectId}`;

  React.useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem(
        "scriptoria-continuity-mode",
      );
      if (savedMode === "auto" || savedMode === "manual") {
        setContinuityRunMode(savedMode);
      }
      const cached = window.sessionStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached) as {
          findings?: AiFindingItem[];
          aiNote?: string | null;
        };
        if (Array.isArray(parsed.findings)) {
          setFindings(parsed.findings);
          setAiNote(parsed.aiNote ?? null);
          setHasRun(true);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [setContinuityRunMode, storageKey]);

  const { data: meta } = useQuery({
    queryKey: ["continuity-meta", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/continuity`);
      if (!res.ok) throw new Error("Failed to load project");
      return (await res.json()) as { projectTitle: string };
    },
  });

  const aiScanMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/continuity`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to run AI continuity scan");
      return (await res.json()) as {
        projectTitle: string;
        aiLoopholes: AiFindingItem[];
        aiPowered: boolean;
        aiNote?: string;
      };
    },
    onSuccess: (res) => {
      const nextFindings = res.aiLoopholes ?? [];
      const nextNote = res.aiNote ?? null;
      setFindings(nextFindings);
      setAiNote(nextNote);
      setHasRun(true);
      setActiveFilter("all");
      try {
        window.sessionStorage.setItem(
          storageKey,
          JSON.stringify({ findings: nextFindings, aiNote: nextNote }),
        );
      } catch {
        // ignore storage errors
      }
    },
  });

  const counts = React.useMemo(() => {
    return {
      high: findings.filter((f) => f.severity === "high").length,
      medium: findings.filter((f) => f.severity === "medium").length,
      low: findings.filter((f) => f.severity === "low").length,
      proposal: findings.filter((f) => f.severity === "proposal").length,
    };
  }, [findings]);

  function handleExportMarkdown() {
    if (!hasRun) return;
    const title = meta?.projectTitle ?? "Screenplay";
    const markdown = buildMarkdownReport(title, findings);
    const blob = new Blob([markdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, "-")}-continuity-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleSections =
    activeFilter === "all"
      ? SECTIONS
      : SECTIONS.filter((s) => s.key === activeFilter);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Continuity &amp; Story Diagnostics
          </p>
          <h1 className="font-serif text-3xl text-ink-primary">
            Continuity Dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            AI analysis of plot loopholes, continuity gaps, character
            motivations, and creative proposals to strengthen your story.
          </p>
          <p className="mt-1.5 text-xs text-ink-muted">
            Commit scan mode:{" "}
            <strong className="text-ink-primary">
              {continuityRunMode === "auto"
                ? "Automatic on New Commit"
                : "Manual"}
            </strong>{" "}
            ·{" "}
            <Link
              href="/settings/ai"
              className="text-accent-ink hover:underline"
            >
              Change in AI Settings
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => aiScanMutation.mutate()}
            disabled={aiScanMutation.isPending}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {aiScanMutation.isPending
                ? "Scanning Story..."
                : hasRun
                  ? "Re-run AI Check"
                  : "Run AI Loophole Check"}
            </span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportMarkdown}
            disabled={!hasRun || findings.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Report</span>
          </Button>
        </div>
      </div>

      {/* 4 Category Stat Cards (clickable to filter) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SECTIONS.map((section) => {
          const isSelected = activeFilter === section.key;
          return (
            <button
              key={section.key}
              type="button"
              onClick={() =>
                setActiveFilter((prev) =>
                  prev === section.key ? "all" : section.key,
                )
              }
              className={`rounded-lg border p-4 text-left transition-colors ${
                isSelected
                  ? "border-accent-ink bg-surface"
                  : "border-border-subtle bg-elevated hover:border-border-strong"
              }`}
            >
              <p className="text-xs text-ink-muted">{section.label}</p>
              <p className={`mt-1 font-serif text-2xl ${section.countClass}`}>
                {counts[section.key]}
              </p>
            </button>
          );
        })}
      </div>

      {activeFilter !== "all" ? (
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>
            Showing{" "}
            <strong className="text-ink-primary">
              {SECTIONS.find((s) => s.key === activeFilter)?.label}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setActiveFilter("all")}
            className="text-accent-ink hover:underline"
          >
            Show all 4 sections
          </button>
        </div>
      ) : null}

      {aiScanMutation.isPending ? (
        <div className="rounded-lg border border-border-subtle bg-elevated p-8 text-sm text-ink-muted">
          Analyzing your scenes for loopholes and story improvement proposals...
        </div>
      ) : aiScanMutation.isError ? (
        <div className="rounded-lg border border-status-danger/30 bg-status-danger/10 p-4 text-sm text-status-danger">
          Could not complete AI continuity scan. Check your API key in AI
          Settings and try again.
        </div>
      ) : !hasRun ? (
        <div className="rounded-lg border border-border-subtle bg-elevated p-8 text-sm text-ink-secondary">
          Click <strong>Run AI Loophole Check</strong> above to scan your
          screenplay and organize findings into{" "}
          <strong>High Severity</strong>, <strong>Medium Severity</strong>,{" "}
          <strong>Low Severity</strong>, and <strong>Story Proposals</strong>.
        </div>
      ) : aiNote ? (
        <div className="rounded-lg border border-border-subtle bg-elevated p-6 text-sm text-ink-muted">
          {aiNote}
        </div>
      ) : (
        <div className="space-y-6">
          {visibleSections.map((section) => {
            const sectionItems = findings.filter(
              (item) => item.severity === section.key,
            );
            const isProposal = section.key === "proposal";

            return (
              <section key={section.key} className="space-y-3">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <h2 className="font-serif text-lg text-ink-primary">
                    {section.label}{" "}
                    <span className="text-sm text-ink-muted">
                      ({sectionItems.length})
                    </span>
                  </h2>
                </div>

                {sectionItems.length === 0 ? (
                  <p className="rounded-lg border border-border-subtle bg-elevated px-4 py-3 text-xs text-ink-muted">
                    {section.emptyText}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {sectionItems.map((item) => (
                      <div
                        key={item.id}
                        className="space-y-2 rounded-lg border border-border-subtle bg-elevated p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {isProposal ? (
                              <Lightbulb className="h-4 w-4 shrink-0 text-accent-ink" />
                            ) : (
                              <ShieldAlert className="h-4 w-4 shrink-0 text-accent-seal" />
                            )}
                            <h3 className="text-sm font-medium text-ink-primary">
                              {item.title}
                            </h3>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge>{item.category.replaceAll("_", " ")}</Badge>
                            <Badge
                              variant={
                                item.severity === "high"
                                  ? "danger"
                                  : item.severity === "proposal"
                                    ? "ink"
                                    : "default"
                              }
                            >
                              {isProposal ? "proposal" : item.severity}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-ink-secondary">
                          {item.description}
                        </p>
                        <p className="text-xs text-accent-ink">
                          {isProposal ? "Proposal: " : "Suggestion: "}
                          {item.suggestion}
                        </p>
                        {item.sceneHeading ? (
                          <Link
                            href={`/studio/${projectId}/write`}
                            className="inline-block text-xs text-ink-muted underline hover:text-ink-primary"
                          >
                            Scene: {item.sceneHeading}
                          </Link>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
