import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { AuthGuardError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  projects,
  storyboardFrames,
  storyboards,
  type Storyboard,
  type StoryboardFrame,
} from "@/lib/db/schema";
import type {
  CreateStoryboardFrameInput,
  CreateStoryboardInput,
} from "@/lib/validators/visuals";

export interface StoryboardWithFrames extends Storyboard {
  frames: StoryboardFrame[];
}

export async function requireStoryboardAccess(
  storyboardId: string,
  userId: string,
): Promise<Storyboard> {
  const rows = await db
    .select({ storyboard: storyboards })
    .from(storyboards)
    .innerJoin(projects, eq(storyboards.projectId, projects.id))
    .where(and(eq(storyboards.id, storyboardId), eq(projects.ownerId, userId)))
    .limit(1);

  const board = rows[0]?.storyboard;
  if (!board) {
    throw new AuthGuardError("Storyboard not found", 404);
  }
  return board;
}

export async function listStoryboards(
  projectId: string,
): Promise<StoryboardWithFrames[]> {
  const boards = await db
    .select()
    .from(storyboards)
    .where(eq(storyboards.projectId, projectId))
    .orderBy(asc(storyboards.createdAt));

  if (boards.length === 0) return [];

  const allFrames = await db
    .select()
    .from(storyboardFrames)
    .orderBy(asc(storyboardFrames.orderIndex));

  const boardSet = new Set(boards.map((b) => b.id));
  const framesByBoard = new Map<string, StoryboardFrame[]>();
  for (const frame of allFrames) {
    if (!boardSet.has(frame.storyboardId)) continue;
    const arr = framesByBoard.get(frame.storyboardId) ?? [];
    arr.push(frame);
    framesByBoard.set(frame.storyboardId, arr);
  }

  return boards.map((b) => ({
    ...b,
    frames: framesByBoard.get(b.id) ?? [],
  }));
}

export async function createStoryboard(
  projectId: string,
  input: CreateStoryboardInput,
): Promise<StoryboardWithFrames> {
  const [created] = await db
    .insert(storyboards)
    .values({
      projectId,
      sceneId: input.sceneId,
      title: input.title,
    })
    .returning();

  if (!created) throw new Error("Failed to create storyboard");
  return { ...created, frames: [] };
}

export async function addStoryboardFrame(
  storyboardId: string,
  userId: string,
  input: CreateStoryboardFrameInput,
): Promise<StoryboardFrame> {
  await requireStoryboardAccess(storyboardId, userId);

  const existing = await db
    .select({ id: storyboardFrames.id })
    .from(storyboardFrames)
    .where(eq(storyboardFrames.storyboardId, storyboardId));

  const [created] = await db
    .insert(storyboardFrames)
    .values({
      storyboardId,
      assetId: input.assetId ?? null,
      orderIndex: existing.length,
      shotType: input.shotType,
      cameraMovement: input.cameraMovement || null,
      actionNotes: input.actionNotes || null,
      dialogueExcerpt: input.dialogueExcerpt || null,
      durationSeconds: input.durationSeconds ?? null,
    })
    .returning();

  if (!created) throw new Error("Failed to create storyboard frame");
  return created;
}

export async function reorderStoryboardFrames(
  storyboardId: string,
  userId: string,
  orderedFrameIds: string[],
): Promise<StoryboardFrame[]> {
  await requireStoryboardAccess(storyboardId, userId);

  const updated: StoryboardFrame[] = [];
  for (let i = 0; i < orderedFrameIds.length; i += 1) {
    const id = orderedFrameIds[i]!;
    const [row] = await db
      .update(storyboardFrames)
      .set({ orderIndex: i })
      .where(
        and(
          eq(storyboardFrames.id, id),
          eq(storyboardFrames.storyboardId, storyboardId),
        ),
      )
      .returning();
    if (row) updated.push(row);
  }
  return updated;
}
