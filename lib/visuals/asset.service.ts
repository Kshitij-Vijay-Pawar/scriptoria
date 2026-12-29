import "server-only";
import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { AuthGuardError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { assets, projects, type Asset } from "@/lib/db/schema";
import {
  buildAssetStorageKey,
  deleteObjectFromStorage,
  getSignedAssetUrl,
  uploadObjectToStorage,
  validateImageUpload,
} from "@/lib/storage/s3-client";
import type { UpdateAssetInput } from "@/lib/validators/visuals";

export interface AssetWithUrl extends Asset {
  signedUrl: string | null;
}

export async function requireAssetAccess(
  assetId: string,
  userId: string,
): Promise<Asset> {
  const rows = await db
    .select({ asset: assets })
    .from(assets)
    .innerJoin(projects, eq(assets.projectId, projects.id))
    .where(and(eq(assets.id, assetId), eq(projects.ownerId, userId)))
    .limit(1);

  const asset = rows[0]?.asset;
  if (!asset) {
    throw new AuthGuardError("Asset not found", 404);
  }
  return asset;
}

export async function listAssets(
  projectId: string,
  filters: {
    entityType?: Asset["entityType"];
    approvalStatus?: Asset["approvalStatus"];
  } = {},
): Promise<AssetWithUrl[]> {
  const conditions = [eq(assets.projectId, projectId)];
  if (filters.entityType) {
    conditions.push(eq(assets.entityType, filters.entityType));
  }
  if (filters.approvalStatus) {
    conditions.push(eq(assets.approvalStatus, filters.approvalStatus));
  }

  const rows = await db
    .select()
    .from(assets)
    .where(and(...conditions))
    .orderBy(desc(assets.createdAt));

  return Promise.all(
    rows.map(async (row) => {
      if (row.generationStatus !== "ready") {
        return { ...row, signedUrl: null };
      }
      if (row.storageKey.startsWith("http://") || row.storageKey.startsWith("https://")) {
        return { ...row, signedUrl: row.storageKey };
      }
      try {
        const signedUrl = await getSignedAssetUrl(row.storageKey);
        return { ...row, signedUrl };
      } catch {
        return { ...row, signedUrl: null };
      }
    }),
  );
}

export async function uploadAsset(params: {
  projectId: string;
  entityType: Asset["entityType"];
  entityId?: string | null;
  category?: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<AssetWithUrl> {
  validateImageUpload(params.mimeType, params.buffer.byteLength);

  const assetId = crypto.randomUUID();
  const storageKey = buildAssetStorageKey(
    params.projectId,
    params.entityType,
    assetId,
    params.mimeType,
  );

  await uploadObjectToStorage(storageKey, params.buffer, params.mimeType);

  const [created] = await db
    .insert(assets)
    .values({
      id: assetId,
      projectId: params.projectId,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      category: params.category ?? "concept_art",
      generationStatus: "ready",
      storageKey,
      mimeType: params.mimeType,
      fileSize: params.buffer.byteLength,
      version: 1,
      approvalStatus: "draft",
    })
    .returning();

  if (!created) {
    throw new Error("Failed to register uploaded asset");
  }

  const signedUrl = await getSignedAssetUrl(storageKey);
  return { ...created, signedUrl };
}

export async function updateAsset(
  assetId: string,
  userId: string,
  input: UpdateAssetInput,
): Promise<Asset> {
  await requireAssetAccess(assetId, userId);

  const [updated] = await db
    .update(assets)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(assets.id, assetId))
    .returning();

  if (!updated) {
    throw new AuthGuardError("Asset not found", 404);
  }
  return updated;
}

export async function deleteAsset(
  assetId: string,
  userId: string,
): Promise<boolean> {
  const asset = await requireAssetAccess(assetId, userId);

  try {
    if (asset.generationStatus === "ready") {
      await deleteObjectFromStorage(asset.storageKey);
    }
  } catch {
    // Proceed with DB cleanup even if object was already removed
  }

  const deleted = await db
    .delete(assets)
    .where(eq(assets.id, assetId))
    .returning({ id: assets.id });

  return deleted.length > 0;
}
