"use client";

import * as React from "react";
import { History, RotateCcw, Save } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Scene, SceneVersion } from "@/lib/db/schema";
import {
  Badge,
  Button,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  Skeleton,
} from "@/components/ui";

export interface VersionHistoryDrawerProps {
  sceneId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestored: (scene: Scene) => void;
}

export function VersionHistoryDrawer({
  sceneId,
  open,
  onOpenChange,
  onRestored,
}: VersionHistoryDrawerProps) {
  const queryClient = useQueryClient();

  const { data: versions, isLoading } = useQuery({
    queryKey: ["scene-versions", sceneId],
    enabled: open && Boolean(sceneId),
    queryFn: async () => {
      const res = await fetch(`/api/scenes/${sceneId}/versions`);
      if (!res.ok) throw new Error("Failed to load version history");
      const body = (await res.json()) as { versions: SceneVersion[] };
      return body.versions;
    },
  });

  const snapshotMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/scenes/${sceneId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "manual" }),
      });
      if (!res.ok) throw new Error("Failed to create snapshot");
      return (await res.json()) as { version: SceneVersion };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["scene-versions", sceneId],
      });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (versionId: string) => {
      const res = await fetch(
        `/api/scenes/${sceneId}/versions/${versionId}/restore`,
        { method: "POST" },
      );
      if (!res.ok) throw new Error("Failed to restore version");
      return (await res.json()) as { scene: Scene };
    },
    onSuccess: ({ scene }) => {
      void queryClient.invalidateQueries({
        queryKey: ["scene-versions", sceneId],
      });
      onRestored(scene);
      onOpenChange(false);
    },
  });

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="right">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-accent-ink" />
          <DrawerTitle>Version History</DrawerTitle>
        </div>
        <DrawerDescription>
          Create checkpoints or restore any previous version of this scene.
        </DrawerDescription>

        <div className="mt-4">
          <Button
            size="sm"
            variant="secondary"
            disabled={!sceneId || snapshotMutation.isPending}
            onClick={() => snapshotMutation.mutate()}
          >
            <Save className="h-3.5 w-3.5" />
            {snapshotMutation.isPending ? "Saving..." : "Create Checkpoint"}
          </Button>
        </div>

        <div className="mt-5 flex-1 space-y-2.5 overflow-y-auto">
          {isLoading ? (
            <>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </>
          ) : !versions || versions.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No snapshots yet. Click &ldquo;Create Checkpoint&rdquo; to save a
              recoverable version.
            </p>
          ) : (
            versions.map((ver) => (
              <div
                key={ver.id}
                className="rounded-md border border-border-subtle bg-surface p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="ink">v{ver.versionNumber}</Badge>
                  <span className="text-[11px] text-ink-muted">
                    {new Date(ver.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1.5 truncate text-xs font-medium text-ink-primary">
                  {ver.heading}
                </p>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="text-[11px] capitalize text-ink-secondary">
                    {ver.reason.replace(/_/g, " ")}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={restoreMutation.isPending}
                    onClick={() => restoreMutation.mutate(ver.id)}
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restore
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
