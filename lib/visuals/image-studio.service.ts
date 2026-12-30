import "server-only";
import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { assets, characters, locations } from "@/lib/db/schema";
import { getProjectById } from "@/lib/projects/project.service";
import { buildAssetStorageKey } from "@/lib/storage/s3-client";
import { buildConsistentImagePrompt } from "./image-consistency";
import type { ImageStudioGenerationType } from "@/lib/validators/ai";

export async function getImageStudioData(projectId: string, ownerId: string) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [projectAssets, projectChars, projectLocs] = await Promise.all([
    db
      .select()
      .from(assets)
      .where(eq(assets.projectId, projectId))
      .orderBy(desc(assets.createdAt)),
    db.select().from(characters).where(eq(characters.projectId, projectId)),
    db.select().from(locations).where(eq(locations.projectId, projectId)),
  ]);

  return {
    assets: projectAssets,
    approvedReferences: projectAssets.filter(
      (a) => a.approvalStatus === "approved",
    ),
    characters: projectChars,
    locations: projectLocs,
  };
}

export async function generateStudioImage(
  projectId: string,
  ownerId: string,
  input: {
    generationType: ImageStudioGenerationType;
    entityType: "character" | "scene" | "moodboard" | "storyboard";
    entityId?: string | null;
    prompt: string;
    aspectRatio: string;
    style?: string;
    lighting?: string;
    cameraAngle?: string;
    model?: string;
    referenceAssetIds?: string[];
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  let entityName: string | null = null;
  let entityDescription: string | null = null;
  let approvedRefIds: string[] = [];

  if (input.entityId) {
    const approvedAssets = await db
      .select({ id: assets.id })
      .from(assets)
      .where(
        and(
          eq(assets.projectId, projectId),
          eq(assets.entityId, input.entityId),
          eq(assets.approvalStatus, "approved"),
        ),
      );
    approvedRefIds = approvedAssets.map((a) => a.id);

    if (input.entityType === "character") {
      const [char] = await db
        .select()
        .from(characters)
        .where(eq(characters.id, input.entityId))
        .limit(1);
      if (char) {
        entityName = char.name;
        entityDescription = char.bio || char.logline;
      }
    }
  }

  const plan = buildConsistentImagePrompt({
    basePrompt: input.prompt,
    generationType: input.generationType,
    style: input.style,
    lighting: input.lighting,
    cameraAngle: input.cameraAngle,
    aspectRatio: input.aspectRatio,
    entityName,
    entityDescription,
    approvedReferenceAssetIds: approvedRefIds,
    explicitReferenceAssetIds: input.referenceAssetIds,
  });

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
      category: input.generationType,
      prompt: plan.finalPrompt,
      aiModel: input.model ?? "gemini-2.5-flash-image",
      generationStatus: "queued",
      referenceAssetIds: plan.mergedReferenceAssetIds,
      storageKey,
      mimeType: "image/png",
      version: 1,
      approvalStatus: "draft",
    })
    .returning();

  return {
    asset: created,
    consistencyPlan: plan,
  };
}

export async function markAssetApprovedReference(
  projectId: string,
  ownerId: string,
  assetId: string,
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [updated] = await db
    .update(assets)
    .set({ approvalStatus: "approved", updatedAt: new Date() })
    .where(and(eq(assets.id, assetId), eq(assets.projectId, projectId)))
    .returning();
  return updated ?? null;
}
