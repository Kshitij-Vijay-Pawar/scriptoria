"use client";

import { AlertTriangle, CheckCircle2, CloudOff, Loader2, RefreshCw } from "lucide-react";
import type { SaveStatus } from "@/lib/screenplay/types";
import { Badge, Button } from "@/components/ui";

export interface SaveStatusIndicatorProps {
  status: SaveStatus;
  onRetry?: () => void;
  onResolveConflict?: () => void;
}

export function SaveStatusIndicator({
  status,
  onRetry,
  onResolveConflict,
}: SaveStatusIndicatorProps) {
  if (status === "saving") {
    return (
      <Badge variant="default" className="gap-1.5">
        <Loader2 className="h-3 w-3 animate-spin" />
        Saving...
      </Badge>
    );
  }

  if (status === "offline") {
    return (
      <Badge variant="warning" className="gap-1.5">
        <CloudOff className="h-3 w-3" />
        Offline (Saved Locally)
      </Badge>
    );
  }

  if (status === "conflict") {
    return (
      <div className="flex items-center gap-1.5">
        <Badge variant="danger" className="gap-1.5">
          <AlertTriangle className="h-3 w-3" />
          Conflict
        </Badge>
        {onResolveConflict ? (
          <Button variant="secondary" size="sm" onClick={onResolveConflict}>
            Resolve
          </Button>
        ) : null}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex items-center gap-1.5">
        <Badge variant="danger">Save failed</Badge>
        {onRetry ? (
          <Button variant="ghost" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3 w-3" />
            Retry
          </Button>
        ) : null}
      </div>
    );
  }

  if (status === "unsaved") {
    return <Badge variant="warning">Unsaved changes</Badge>;
  }

  return (
    <Badge variant="success" className="gap-1.5">
      <CheckCircle2 className="h-3 w-3" />
      Saved
    </Badge>
  );
}
