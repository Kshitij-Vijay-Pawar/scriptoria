"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ExternalLink,
  ListTodo,
  Loader2,
} from "lucide-react";
import type {
  CopilotStepStatus,
  ParsedCopilotMessage,
} from "@/lib/ai/copilot-actions";

interface CopilotWorkflowCardProps {
  projectId: string;
  parsed: ParsedCopilotMessage;
  isStreaming: boolean;
}

interface UnifiedStepItem {
  key: string;
  label: string;
  detail?: string;
  status: CopilotStepStatus;
  kind: "system" | "plan" | "review";
}

function buildWorkflowItems(
  parsed: ParsedCopilotMessage,
  isStreaming: boolean,
): UnifiedStepItem[] {
  const items: UnifiedStepItem[] = [];

  for (const step of parsed.steps) {
    // Skip duplicate "update_memory" system step if we already have a memory plan task and will show detail there
    items.push({
      key: `sys-${step.id}`,
      label: step.label,
      detail: step.detail,
      status: !isStreaming && step.status === "in_progress" ? "done" : step.status,
      kind: "system",
    });
  }

  // Add AI planned tasks with real-time progress inference
  if (parsed.plan.length > 0) {
    const completedActionsCount = parsed.actions.length;
    let scriptTaskIndex = 0;

    for (const task of parsed.plan) {
      let status: CopilotStepStatus = "done";

      if (isStreaming) {
        if (task.type === "memory") {
          if (parsed.memoryApplied || (parsed.memoryOps.length > 0 && !parsed.hasPendingMemoryBlock)) {
            status = "done";
          } else if (parsed.hasPendingMemoryBlock || !parsed.hasPendingPlanBlock) {
            status = "in_progress";
          } else {
            status = "pending";
          }
        } else if (
          task.type === "scene" ||
          task.type === "act" ||
          task.type === "sequence" ||
          task.type === "character" ||
          task.type === "location" ||
          task.type === "timeline" ||
          task.type === "board"
        ) {
          if (parsed.hasPendingActionBlock || completedActionsCount > 0) {
            if (scriptTaskIndex < completedActionsCount) {
              status = "done";
            } else if (scriptTaskIndex === completedActionsCount) {
              status = "in_progress";
            } else {
              status = "pending";
            }
          } else if (parsed.prose.length > 0) {
            status = scriptTaskIndex === 0 ? "in_progress" : "pending";
          } else {
            status = "pending";
          }
          scriptTaskIndex += 1;
        } else if (task.type === "review") {
          status = "pending";
        } else {
          status = parsed.prose.length > 0 ? "done" : "in_progress";
        }
      }

      items.push({
        key: `plan-${task.id}`,
        label: task.title,
        status,
        kind: "plan",
      });
    }
  } else if (isStreaming && parsed.hasPendingPlanBlock) {
    items.push({
      key: "plan-building",
      label: "Creating task list...",
      status: "in_progress",
      kind: "plan",
    });
  }

  // Final review step when script changes are proposed
  if (!isStreaming && parsed.actions.length > 0) {
    items.push({
      key: "review-ready",
      label: `Ready for review (${parsed.actions.length} ${parsed.actions.length === 1 ? "change" : "changes"})`,
      detail: "Inspect diffs below to Accept or Reject",
      status: "done",
      kind: "review",
    });
  }

  return items;
}

export function CopilotWorkflowCard({
  projectId,
  parsed,
  isStreaming,
}: CopilotWorkflowCardProps) {
  const items = React.useMemo(
    () => buildWorkflowItems(parsed, isStreaming),
    [parsed, isStreaming],
  );

  const [expanded, setExpanded] = React.useState(true);

  // Auto-expand while streaming; keep expanded if there's a plan or memory update
  React.useEffect(() => {
    if (isStreaming) {
      setExpanded(true);
    }
  }, [isStreaming]);

  const hasMemoryUpdates =
    parsed.memoryApplied &&
    parsed.memoryApplied.added +
      parsed.memoryApplied.updated +
      parsed.memoryApplied.deleted >
      0;

  if (items.length === 0 && !hasMemoryUpdates) {
    return null;
  }

  const activeItem = items.find((i) => i.status === "in_progress");
  const doneCount = items.filter((i) => i.status === "done").length;

  return (
    <div className="my-2 overflow-hidden rounded-lg border border-border-subtle bg-elevated/40 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors hover:bg-elevated/70"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {isStreaming ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-primary" />
          ) : (
            <ListTodo className="h-3.5 w-3.5 shrink-0 text-accent-primary" />
          )}
          <span className="truncate font-medium text-ink-primary">
            {isStreaming && activeItem
              ? activeItem.label
              : `Completed ${doneCount}/${items.length} steps`}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1 text-[10px] text-ink-muted">
          <span>{expanded ? "Hide" : "Steps"}</span>
          {expanded ? (
            <ChevronDown className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
        </div>
      </button>

      {expanded ? (
        <div className="space-y-1.5 border-t border-border-subtle/70 px-2.5 py-2">
          {items.map((item) => (
            <div key={item.key} className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0">
                {item.status === "done" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : item.status === "in_progress" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-primary" />
                ) : item.status === "error" ? (
                  <AlertCircle className="h-3.5 w-3.5 text-status-danger" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-ink-muted/50" />
                )}
              </span>
              <div className="min-w-0 flex-1 leading-snug">
                <span
                  className={
                    item.status === "in_progress"
                      ? "font-medium text-ink-primary"
                      : item.status === "pending"
                        ? "text-ink-muted"
                        : "text-ink-secondary"
                  }
                >
                  {item.label}
                </span>
                {item.detail ? (
                  <span className="ml-1.5 text-[10px] text-ink-muted">
                    · {item.detail}
                  </span>
                ) : null}
              </div>
            </div>
          ))}

          {hasMemoryUpdates && parsed.memoryApplied ? (
            <div className="mt-2 rounded-md border border-accent-primary/25 bg-accent-primary/8 p-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-primary">
                  <Brain className="h-3.5 w-3.5 text-accent-primary" />
                  <span>Project Memory Updated</span>
                </div>
                <Link
                  href={`/studio/${projectId}/memory`}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-accent-primary hover:underline"
                >
                  View Memory
                  <ExternalLink className="h-2.5 w-2.5" />
                </Link>
              </div>
              <ul className="mt-1.5 space-y-1">
                {parsed.memoryApplied.items.map((m, idx) => (
                  <li
                    key={`${m.memoryId}-${idx}`}
                    className="flex items-start gap-1.5 text-[11px] leading-snug text-ink-secondary"
                  >
                    <span
                      className={`mt-0.5 shrink-0 rounded px-1 py-0.2 font-mono text-[9px] font-semibold uppercase ${
                        m.op === "delete"
                          ? "bg-red-500/15 text-red-700 dark:text-red-300"
                          : m.op === "update"
                            ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                            : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      }`}
                    >
                      {m.op}
                    </span>
                    <span className="min-w-0 flex-1">{m.content}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
