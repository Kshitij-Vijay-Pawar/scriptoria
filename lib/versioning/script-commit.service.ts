import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  scenes,
  scriptCommits,
  scripts,
  type ScriptCommitSnapshot,
} from "@/lib/db/schema";
import { getProjectById } from "@/lib/projects/project.service";

function countSnapshotWords(snapshot: ScriptCommitSnapshot): number {
  let words = 0;
  for (const s of snapshot.scenes) {
    const text = JSON.stringify(s.screenplayBlocks ?? {});
    words += text.split(/\s+/).filter(Boolean).length;
  }
  return words;
}

export async function listScriptCommits(projectId: string, ownerId: string) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  return db
    .select()
    .from(scriptCommits)
    .where(eq(scriptCommits.projectId, projectId))
    .orderBy(desc(scriptCommits.commitNumber));
}

export async function pushScriptCommit(
  projectId: string,
  ownerId: string,
  input: { message: string; description?: string },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [script] = await db
    .select()
    .from(scripts)
    .where(eq(scripts.projectId, projectId))
    .limit(1);
  if (!script) {
    throw new Error("No script found for this project");
  }

  const projectScenes = await db
    .select()
    .from(scenes)
    .where(eq(scenes.scriptId, script.id))
    .orderBy(asc(scenes.orderIndex));

  const [latestCommit] = await db
    .select()
    .from(scriptCommits)
    .where(eq(scriptCommits.scriptId, script.id))
    .orderBy(desc(scriptCommits.commitNumber))
    .limit(1);

  const snapshot: ScriptCommitSnapshot = {
    scriptTitle: script.title,
    scenes: projectScenes.map((s) => ({
      id: s.id,
      actId: s.actId,
      sequenceId: s.sequenceId,
      orderIndex: s.orderIndex,
      sceneNumber: s.sceneNumber,
      heading: s.heading,
      synopsis: s.synopsis,
      screenplayBlocks: s.screenplayBlocks,
    })),
  };

  const nextCommitNumber = (latestCommit?.commitNumber ?? 0) + 1;

  const [created] = await db
    .insert(scriptCommits)
    .values({
      projectId,
      scriptId: script.id,
      authorId: ownerId,
      commitNumber: nextCommitNumber,
      parentCommitId: latestCommit?.id ?? null,
      message: input.message,
      description: input.description || null,
      snapshotJson: snapshot,
      statsJson: {
        sceneCount: snapshot.scenes.length,
        wordCount: countSnapshotWords(snapshot),
        scenesModified: snapshot.scenes.length,
      },
      isRestoreCommit: false,
      restoredFromCommitId: null,
    })
    .returning();

  return created;
}

export async function restoreScriptCommit(
  projectId: string,
  ownerId: string,
  commitId: string,
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [target] = await db
    .select()
    .from(scriptCommits)
    .where(
      and(
        eq(scriptCommits.id, commitId),
        eq(scriptCommits.projectId, projectId),
      ),
    )
    .limit(1);
  if (!target) return null;

  // Restore each scene present in the snapshot
  for (const snapScene of target.snapshotJson.scenes) {
    await db
      .update(scenes)
      .set({
        heading: snapScene.heading,
        synopsis: snapScene.synopsis,
        orderIndex: snapScene.orderIndex,
        sceneNumber: snapScene.sceneNumber,
        screenplayBlocks: snapScene.screenplayBlocks,
        updatedAt: new Date(),
      })
      .where(eq(scenes.id, snapScene.id));
  }

  const [latestCommit] = await db
    .select()
    .from(scriptCommits)
    .where(eq(scriptCommits.scriptId, target.scriptId))
    .orderBy(desc(scriptCommits.commitNumber))
    .limit(1);

  const [restoreCommit] = await db
    .insert(scriptCommits)
    .values({
      projectId,
      scriptId: target.scriptId,
      authorId: ownerId,
      commitNumber: (latestCommit?.commitNumber ?? 0) + 1,
      parentCommitId: latestCommit?.id ?? null,
      message: `Restored to v${target.commitNumber}: ${target.message}`,
      description: `Rollback to commit v${target.commitNumber}`,
      snapshotJson: target.snapshotJson,
      statsJson: target.statsJson,
      isRestoreCommit: true,
      restoredFromCommitId: target.id,
    })
    .returning();

  return restoreCommit;
}
