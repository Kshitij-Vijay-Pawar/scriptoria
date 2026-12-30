"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Image as ImageIcon, Sparkles } from "lucide-react";
import { Badge, Button, Input, Textarea } from "@/components/ui";
import type { Asset, Character } from "@/lib/db/schema";
import type { ImageStudioGenerationType } from "@/lib/validators/ai";

const GENERATION_TYPES: Array<{
  value: ImageStudioGenerationType;
  label: string;
}> = [
  { value: "character_portrait", label: "Character Portrait" },
  { value: "character_costume", label: "Character Costume" },
  { value: "facial_expression", label: "Facial Expression" },
  { value: "location", label: "Location" },
  { value: "scene_concept", label: "Scene Concept" },
  { value: "storyboard_frame", label: "Storyboard Frame" },
  { value: "prop", label: "Prop" },
  { value: "vehicle", label: "Vehicle" },
  { value: "poster", label: "Poster" },
  { value: "moodboard", label: "Moodboard" },
];

export function ImageStudioWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [generationType, setGenerationType] =
    React.useState<ImageStudioGenerationType>("character_portrait");
  const [entityId, setEntityId] = React.useState("");
  const [prompt, setPrompt] = React.useState("");
  const [aspectRatio, setAspectRatio] = React.useState<
    "1:1" | "16:9" | "9:16" | "4:3" | "3:4"
  >("16:9");
  const [style, setStyle] = React.useState("cinematic 35mm film still");
  const [lighting, setLighting] = React.useState("moody chiaroscuro");
  const [cameraAngle, setCameraAngle] = React.useState("medium close-up");

  const { data } = useQuery({
    queryKey: ["image-studio", projectId],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/image-studio`);
      if (!res.ok) throw new Error("Failed to load image studio");
      return (await res.json()) as {
        assets: Asset[];
        approvedReferences: Asset[];
        characters: Character[];
      };
    },
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/image-studio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generationType,
          entityType: generationType.startsWith("character")
            ? "character"
            : generationType === "storyboard_frame"
              ? "storyboard"
              : generationType === "moodboard"
                ? "moodboard"
                : "scene",
          entityId: entityId || null,
          prompt,
          aspectRatio,
          style,
          lighting,
          cameraAngle,
        }),
      });
      if (!res.ok) throw new Error("Failed to enqueue image generation");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["image-studio", projectId] });
      setPrompt("");
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (assetId: string) => {
      const res = await fetch(`/api/projects/${projectId}/image-studio`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId }),
      });
      if (!res.ok) throw new Error("Failed to approve reference");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["image-studio", projectId] });
    },
  });

  const matchingApprovedCount = entityId
    ? (data?.approvedReferences ?? []).filter((a) => a.entityId === entityId)
        .length
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-border-subtle pb-4">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          Visual AI Studio
        </p>
        <h1 className="font-serif text-3xl text-ink-primary">
          Visual AI Image Studio
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Generate consistent character portraits, costumes, locations, and storyboard frames with automatic approved-reference injection.
        </p>
      </div>

      <div className="rounded-lg border border-border-subtle bg-elevated p-5 space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-ink-secondary">
              Generation Type
            </label>
            <select
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink-primary"
              value={generationType}
              onChange={(e) =>
                setGenerationType(e.target.value as ImageStudioGenerationType)
              }
            >
              {GENERATION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-ink-secondary">
              Linked Character (Consistency)
            </label>
            <select
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink-primary"
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
            >
              <option value="">None / General</option>
              {(data?.characters ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-ink-secondary">
              Aspect Ratio
            </label>
            <select
              className="w-full rounded-md border border-border-strong bg-canvas px-3 py-2 text-sm text-ink-primary"
              value={aspectRatio}
              onChange={(e) =>
                setAspectRatio(
                  e.target.value as "1:1" | "16:9" | "9:16" | "4:3" | "3:4",
                )
              }
            >
              <option value="16:9">16:9 Widescreen</option>
              <option value="1:1">1:1 Square</option>
              <option value="3:4">3:4 Portrait</option>
              <option value="4:3">4:3 Classic</option>
              <option value="9:16">9:16 Vertical</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Input
            placeholder="Style (e.g. 35mm film still)"
            value={style}
            onChange={(e) => setStyle(e.target.value)}
          />
          <Input
            placeholder="Lighting (e.g. golden hour)"
            value={lighting}
            onChange={(e) => setLighting(e.target.value)}
          />
          <Input
            placeholder="Camera angle (e.g. medium close-up)"
            value={cameraAngle}
            onChange={(e) => setCameraAngle(e.target.value)}
          />
        </div>

        <Textarea
          rows={3}
          placeholder="Describe the shot, expression, costume, or environment..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-secondary">
            {matchingApprovedCount > 0
              ? `Image Consistency active: ${matchingApprovedCount} approved canonical reference(s) will be injected automatically.`
              : "Tip: Mark any generated image as an Approved Reference to lock visual continuity."}
          </p>
          <Button
            disabled={!prompt.trim() || generateMutation.isPending}
            onClick={() => generateMutation.mutate()}
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {generateMutation.isPending ? "Queueing..." : "Generate Image"}
            </span>
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-medium text-ink-primary">
          Generation History ({data?.assets.length ?? 0})
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(data?.assets ?? []).map((asset) => (
            <div
              key={asset.id}
              className="rounded-lg border border-border-subtle bg-elevated p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-accent-ink" />
                  <Badge>{asset.category ?? asset.entityType}</Badge>
                  <Badge variant={asset.approvalStatus === "approved" ? "ink" : "default"}>
                    {asset.approvalStatus}
                  </Badge>
                </div>
                {asset.approvalStatus !== "approved" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => approveMutation.mutate(asset.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Mark Approved Reference</span>
                  </Button>
                ) : null}
              </div>
              <p className="text-xs text-ink-secondary line-clamp-3">
                {asset.prompt}
              </p>
              <p className="text-[11px] text-ink-muted">
                Model: {asset.aiModel ?? "gemini-2.5-flash-image"} · Status:{" "}
                {asset.generationStatus} · References:{" "}
                {asset.referenceAssetIds.length}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
