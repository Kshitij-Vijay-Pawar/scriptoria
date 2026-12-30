import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireProjectAccess } from "@/lib/auth/require-auth";
import { db } from "@/lib/db";
import {
  scenes,
  scripts,
  type ProjectAccessRole,
  type Scene,
} from "@/lib/db/schema";
import type {
  CreateSceneInput,
  ReorderScenesInput,
  UpdateSceneInput,
} from "@/lib/validators/screenplay";
import { createEmptySceneDoc, requireScriptAccess } from "./script.service";
import { syncSceneEntityLinks } from "@/lib/story-bible/scene-linking.service";

export async function requireSceneAccess(
  sceneId: string,
  userId: string,
  minRole: ProjectAccessRole = "commenter",
): Promise<Scene> {
  const rows = await db
    .select({ scene: scenes, projectId: scripts.projectId })
    .from(scenes)
    .innerJoin(scripts, eq(scenes.scriptId, scripts.id))
    .where(eq(scenes.id, sceneId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    throw new AuthGuardError("Scene not found", 404);
  }

  await requireProjectAccess(row.projectId, userId, minRole);
  return row.scene;
}

export async function createScene(
  scriptId: string,
  userId: string,
  input: CreateSceneInput,
): Promise<Scene> {
  await requireScriptAccess(scriptId, userId, "editor");

  const existing = await db
    .select({ id: scenes.id })
    .from(scenes)
    .where(eq(scenes.scriptId, scriptId));

  const nextOrderIndex = existing.length;
  const heading = input.heading.trim() || "INT. UNTITLED - DAY";

  const [created] = await db
    .insert(scenes)
    .values({
      scriptId,
      actId: input.actId,
      sequenceId: input.sequenceId,
      orderIndex: nextOrderIndex,
      sceneNumber: String(nextOrderIndex + 1),
      heading,
      synopsis: input.synopsis ?? null,
      screenplayBlocks: input.screenplayBlocks ?? createEmptySceneDoc(heading),
      version: 1,
    })
    .returning();

  if (!created) {
    throw new Error("Failed to create scene");
  }

  return created;
}

export type SceneLockUpdateResult =
  | { ok: true; scene: Scene }
  | { ok: false; conflict: true; latest: Scene };

export async function updateSceneWithLock(
  sceneId: string,
  userId: string,
  input: UpdateSceneInput,
): Promise<SceneLockUpdateResult> {
  await requireSceneAccess(sceneId, userId, "editor");

  const [updated] = await db
    .update(scenes)
    .set({
      ...(input.heading !== undefined ? { heading: input.heading } : {}),
      ...(input.synopsis !== undefined ? { synopsis: input.synopsis } : {}),
      ...(input.sceneNumber !== undefined
        ? { sceneNumber: input.sceneNumber }
        : {}),
      screenplayBlocks: input.screenplayBlocks,
      version: sql`${scenes.version} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(eq(scenes.id, sceneId), eq(scenes.version, input.expectedVersion)),
    )
    .returning();

  if (updated) {
    // Non-blocking automatic Story Bible entity linking
    void syncSceneEntityLinks(
      updated.id,
      updated.scriptId,
      updated.heading,
      updated.screenplayBlocks,
    ).catch(() => {});
    return { ok: true, scene: updated };
  }

  const latest = await requireSceneAccess(sceneId, userId);
  return { ok: false, conflict: true, latest };
}

export async function reorderScenes(
  scriptId: string,
  userId: string,
  input: ReorderScenesInput,
): Promise<Scene[]> {
  await requireScriptAccess(scriptId, userId, "editor");

  const updatedScenes: Scene[] = [];
  for (const item of input.orderedScenes) {
    const [updated] = await db
      .update(scenes)
      .set({
        orderIndex: item.orderIndex,
        sceneNumber: String(item.orderIndex + 1),
        ...(item.actId ? { actId: item.actId } : {}),
        ...(item.sequenceId ? { sequenceId: item.sequenceId } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(scenes.id, item.id), eq(scenes.scriptId, scriptId)))
      .returning();

    if (updated) {
      updatedScenes.push(updated);
    }
  }

  return updatedScenes;
}

export async function deleteScene(
  sceneId: string,
  userId: string,
): Promise<boolean> {
  await requireSceneAccess(sceneId, userId, "editor");

  const deleted = await db
    .delete(scenes)
    .where(eq(scenes.id, sceneId))
    .returning({ id: scenes.id });

  return deleted.length > 0;
}
