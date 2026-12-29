"use client";

import * as React from "react";
import { CheckCircle2, Image as ImageIcon, Sparkles, Trash2, Upload } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AssetWithUrl } from "@/lib/visuals/asset.service";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Skeleton,
  Textarea,
} from "@/components/ui";

export function VisualsWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [entityFilter, setEntityFilter] = React.useState<string>("");
  const [approvalFilter, setApprovalFilter] = React.useState<string>("");
  const [selected, setSelected] = React.useState<AssetWithUrl | null>(null);
  const [genOpen, setGenOpen] = React.useState(false);
  const [prompt, setPrompt] = React.useState("");
  const [uploadEntityType, setUploadEntityType] = React.useState<
    "character" | "scene" | "location" | "moodboard" | "storyboard"
  >("moodboard");
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const { data: assets, isLoading } = useQuery({
    queryKey: ["assets", projectId, entityFilter, approvalFilter],
    refetchInterval: (query) => {
      const list = query.state.data ?? [];
      const hasPending = list.some(
        (a) =>
          a.generationStatus === "queued" || a.generationStatus === "generating",
      );
      return hasPending ? 4000 : false;
    },
    queryFn: async () => {
      const params = new URLSearchParams();
      if (entityFilter) params.set("entityType", entityFilter);
      if (approvalFilter) params.set("approvalStatus", approvalFilter);
      const qs = params.toString();
      const res = await fetch(
        `/api/projects/${projectId}/assets${qs ? `?${qs}` : ""}`,
      );
      if (!res.ok) throw new Error("Failed to load assets");
      const body = (await res.json()) as { assets: AssetWithUrl[] };
      return body.assets;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("entityType", uploadEntityType);
      formData.append("category", "concept_art");

      const res = await fetch(`/api/projects/${projectId}/assets`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Upload failed");
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assets", projectId] });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/assets/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          entityType: uploadEntityType,
          category: "concept_art",
        }),
      });
      if (!res.ok) throw new Error("Failed to queue image generation");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assets", projectId] });
      setPrompt("");
      setGenOpen(false);
    },
  });

  const updateApprovalMutation = useMutation({
    mutationFn: async ({
      assetId,
      approvalStatus,
    }: {
      assetId: string;
      approvalStatus: "draft" | "approved" | "archived";
    }) => {
      const res = await fetch(`/api/assets/${assetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalStatus }),
      });
      if (!res.ok) throw new Error("Failed to update asset");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assets", projectId] });
      setSelected(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (assetId: string) => {
      await fetch(`/api/assets/${assetId}`, { method: "DELETE" });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assets", projectId] });
      setSelected(null);
    },
  });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink-primary">
            Visual Production Studio
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Managed reference images, moodboards, and async AI concept art stored
            in Neon Object Storage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) uploadMutation.mutate(file);
              e.target.value = "";
            }}
          />
          <Button
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadMutation.isPending}
          >
            <Upload className="h-4 w-4" />
            {uploadMutation.isPending ? "Uploading..." : "Upload Image"}
          </Button>
          <Button onClick={() => setGenOpen(true)}>
            <Sparkles className="h-4 w-4" />
            Generate Concept
          </Button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="h-9 rounded-md border border-border-strong bg-elevated px-3 text-xs text-ink-primary"
          aria-label="Filter by entity type"
        >
          <option value="">All types</option>
          <option value="character">Character</option>
          <option value="scene">Scene</option>
          <option value="location">Location</option>
          <option value="moodboard">Moodboard</option>
          <option value="storyboard">Storyboard</option>
        </select>

        <select
          value={approvalFilter}
          onChange={(e) => setApprovalFilter(e.target.value)}
          className="h-9 rounded-md border border-border-strong bg-elevated px-3 text-xs text-ink-primary"
          aria-label="Filter by approval status"
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="approved">Approved</option>
          <option value="archived">Archived</option>
        </select>

        {uploadMutation.error ? (
          <p className="text-xs text-status-danger">
            {uploadMutation.error.message}
          </p>
        ) : null}
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        ) : !assets || assets.length === 0 ? (
          <EmptyState
            icon={<ImageIcon className="h-5 w-5" />}
            title="No visual assets yet"
            description="Upload reference photography or queue an AI concept art generation to build your moodboard."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={() => setSelected(asset)}
                className="overflow-hidden rounded-lg border border-border-subtle bg-elevated text-left transition-colors hover:border-border-strong cursor-pointer"
              >
                <div className="flex h-44 items-center justify-center bg-surface">
                  {asset.signedUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={asset.signedUrl}
                      alt={asset.prompt || asset.category}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Badge variant="warning">{asset.generationStatus}</Badge>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="ink">{asset.entityType}</Badge>
                    <Badge
                      variant={
                        asset.approvalStatus === "approved"
                          ? "success"
                          : "default"
                      }
                    >
                      {asset.approvalStatus}
                    </Badge>
                  </div>
                  {asset.prompt ? (
                    <p className="mt-2 line-clamp-2 text-xs text-ink-secondary">
                      {asset.prompt}
                    </p>
                  ) : null}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Queue AI Concept Art</DialogTitle>
            <DialogDescription>
              Image generation runs asynchronously in the background so your
              writing flow is never interrupted.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              generateMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Target Category
              </label>
              <select
                value={uploadEntityType}
                onChange={(e) =>
                  setUploadEntityType(e.target.value as typeof uploadEntityType)
                }
                className="flex h-9 w-full rounded-md border border-border-strong bg-elevated px-3 text-sm"
              >
                <option value="moodboard">Moodboard</option>
                <option value="character">Character Portrait</option>
                <option value="location">Location Reference</option>
                <option value="scene">Scene Keyframe</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-secondary">
                Visual Prompt
              </label>
              <Textarea
                required
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="35mm anamorphic still of a vintage projection booth, warm tungsten rim light..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setGenOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={generateMutation.isPending}>
                {generateMutation.isPending ? "Queuing..." : "Enqueue Generation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(o) => !o && setSelected(null)}
      >
        <DialogContent>
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>Asset Details</DialogTitle>
                <DialogDescription>
                  {selected.entityType} · v{selected.version} ·{" "}
                  {selected.approvalStatus}
                </DialogDescription>
              </DialogHeader>
              {selected.signedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selected.signedUrl}
                  alt={selected.prompt || "Asset preview"}
                  className="mt-4 max-h-72 w-full rounded-md object-contain bg-surface"
                />
              ) : null}
              {selected.prompt ? (
                <p className="mt-3 text-xs text-ink-secondary">
                  Prompt: {selected.prompt}
                </p>
              ) : null}
              <DialogFooter>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => deleteMutation.mutate(selected.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    updateApprovalMutation.mutate({
                      assetId: selected.id,
                      approvalStatus: "archived",
                    })
                  }
                >
                  Archive
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    updateApprovalMutation.mutate({
                      assetId: selected.id,
                      approvalStatus: "approved",
                    })
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
