import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { AuthGuardError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  scenes,
  sceneVersions,
  type Scene,
  type SceneVersion,
} from "@/lib/db/schema";
import { requireSceneAccess } from "./scene.service";

export async function createSceneVersion(
  sceneId: string,
  userId: string,
  reason: SceneVersion["reason"] = "manual",
): Promise<SceneVersion> {
  const scene = await requireSceneAccess(sceneId, userId);

  const [snapshot] = await db
    .insert(sceneVersions)
    .values({
      sceneId: scene.id,
      versionNumber: scene.version,
      heading: scene.heading,
      screenplayBlocks: scene.screenplayBlocks,
      reason,
      createdBy: userId,
    })
    .returning();

  if (!snapshot) {
    throw new Error("Failed to create scene version snapshot");
  }

  return snapshot;
}

export async function listSceneVersions(
  sceneId: string,
  userId: string,
): Promise<SceneVersion[]> {
  await requireSceneAccess(sceneId, userId);

  return db
    .select()
    .from(sceneVersions)
    .where(eq(sceneVersions.sceneId, sceneId))
    .orderBy(desc(sceneVersions.createdAt));
}

export async function restoreSceneVersion(
  sceneId: string,
  versionId: string,
  userId: string,
): Promise<Scene> {
  const current = await requireSceneAccess(sceneId, userId);

  const [target] = await db
    .select()
    .from(sceneVersions)
    .where(
      and(
        eq(sceneVersions.id, versionId),
        eq(sceneVersions.sceneId, current.id),
      ),
    )
    .limit(1);

  if (!target) {
    throw new AuthGuardError("Scene version not found", 404);
  }

  // Always snapshot current state before restoring
  await db.insert(sceneVersions).values({
    sceneId: current.id,
    versionNumber: current.version,
    heading: current.heading,
    screenplayBlocks: current.screenplayBlocks,
    reason: "restore",
    createdBy: userId,
  });

  const [restored] = await db
    .update(scenes)
    .set({
      heading: target.heading,
      screenplayBlocks: target.screenplayBlocks,
      version: sql`${scenes.version} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(scenes.id, current.id))
    .returning();

  if (!restored) {
    throw new Error("Failed to restore scene version");
  }

  return restored;
}
