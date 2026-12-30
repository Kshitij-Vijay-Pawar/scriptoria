export interface ConsistencyReferenceInput {
  basePrompt: string;
  generationType: string;
  style?: string;
  lighting?: string;
  cameraAngle?: string;
  aspectRatio?: string;
  entityName?: string | null;
  entityDescription?: string | null;
  approvedReferenceAssetIds: string[];
  explicitReferenceAssetIds?: string[];
}

export interface ConsistentGenerationPlan {
  finalPrompt: string;
  mergedReferenceAssetIds: string[];
  injectedApprovedCount: number;
}

/**
 * Image Consistency System (Phase 12 Section 3):
 * Automatically injects approved canonical reference asset IDs and the
 * entity's physical description into new generations to maintain continuity.
 */
export function buildConsistentImagePrompt(
  input: ConsistencyReferenceInput,
): ConsistentGenerationPlan {
  const mergedSet = new Set<string>([
    ...input.approvedReferenceAssetIds,
    ...(input.explicitReferenceAssetIds ?? []),
  ]);

  const segments: string[] = [input.basePrompt.trim()];

  if (input.entityName) {
    segments.push(`Subject: ${input.entityName}`);
  }
  if (input.entityDescription?.trim()) {
    segments.push(`Canonical Appearance: ${input.entityDescription.trim()}`);
  }
  if (input.style) {
    segments.push(`Style: ${input.style}`);
  }
  if (input.lighting) {
    segments.push(`Lighting: ${input.lighting}`);
  }
  if (input.cameraAngle) {
    segments.push(`Camera: ${input.cameraAngle}`);
  }
  if (input.aspectRatio) {
    segments.push(`Aspect Ratio: ${input.aspectRatio}`);
  }
  if (input.approvedReferenceAssetIds.length > 0) {
    segments.push(
      `Maintain strict visual consistency with ${input.approvedReferenceAssetIds.length} approved canonical reference image(s).`,
    );
  }

  return {
    finalPrompt: segments.join(" | "),
    mergedReferenceAssetIds: Array.from(mergedSet),
    injectedApprovedCount: input.approvedReferenceAssetIds.length,
  };
}
