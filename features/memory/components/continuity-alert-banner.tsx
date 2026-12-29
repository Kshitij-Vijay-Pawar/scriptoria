"use client";

import { AlertTriangle } from "lucide-react";
import type { ContinuityAlert } from "@/lib/ai/memory/continuity-check.service";

export function ContinuityAlertBanner({
  alerts,
}: {
  alerts: ContinuityAlert[];
}) {
  if (alerts.length === 0) return null;

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 border-b border-status-warning/30 bg-status-warning/10 px-4 py-2 text-xs text-status-warning"
    >
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <div className="space-y-0.5">
        <p className="font-medium">
          Continuity Alert ({alerts.length})
        </p>
        {alerts.map((alert) => (
          <p key={alert.memoryId}>{alert.message}</p>
        ))}
      </div>
    </div>
  );
}
