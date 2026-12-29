import "server-only";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { assets, type Asset } from "@/lib/db/schema";
import { buildAssetStorageKey } from "@/lib/storage/s3-client";
import type { GenerateImageInput } from "@/lib/validators/visuals";

/**
 * Non-blocking async image-generation queue entry point.
 * Immediately inserts a `queued` asset record and returns so the screenplay
 * editor is never blocked.
 */
export async function enqueueImageGeneration(
  projectId: string,
  input: GenerateImageInput,
): Promise<Asset> {
  const assetId = crypto.randomUUID();
  const storageKey = buildAssetStorageKey(
    projectId,
    input.entityType,
    assetId,
    "image/png",
  );

  const [created] = await db
    .insert(assets)
    .values({
      id: assetId,
      projectId,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      category: input.category,
      prompt: input.prompt,
      aiModel: "gemini-2.5-flash-image",
      generationStatus: "queued",
      referenceAssetIds: input.referenceAssetIds,
      storageKey,
      mimeType: "image/png",
      version: 1,
      approvalStatus: "draft",
    })
    .returning();

  if (!created) {
    throw new Error("Failed to enqueue image generation");
  }

  return created;
}

export async function markAssetGenerationStatus(
  assetId: string,
  status: Asset["generationStatus"],
): Promise<void> {
  await db
    .update(assets)
    .set({ generationStatus: status, updatedAt: new Date() })
    .where(eq(assets.id, assetId));
}
