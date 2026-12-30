import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  conspiracyLinks,
  projects,
  visualBoards,
  type ConspiracyLink,
  type ConspiracyVisibility,
  type VisualBoard,
  type VisualBoardEngine,
  type VisualBoardType,
} from "@/lib/db/schema";
import { resolveEngineForBoardType } from "@/features/boards/board-engine-helpers";

async function assertProjectOwner(projectId: string, ownerId: string) {
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, ownerId)))
    .limit(1);
  if (!project) {
    throw new Error("Project not found");
  }
}

export async function listProjectBoards(
  projectId: string,
  ownerId: string,
): Promise<VisualBoard[]> {
  await assertProjectOwner(projectId, ownerId);

  const existing = await db
    .select()
    .from(visualBoards)
    .where(eq(visualBoards.projectId, projectId))
    .orderBy(asc(visualBoards.createdAt));

  if (existing.length === 0) {
    const [defaultMain] = await db
      .insert(visualBoards)
      .values({
        projectId,
        title: "Main Board",
        boardType: "main",
        engine: resolveEngineForBoardType("main"),
        actId: null,
        canvasStateJson: {},
      })
      .returning();

    return defaultMain ? [defaultMain] : [];
  }

  // Keep the default "main" board first in the pages list
  const mainIndex = existing.findIndex((b) => b.boardType === "main");
  if (mainIndex > 0) {
    const mainBoard = existing[mainIndex]!;
    return [
      mainBoard,
      ...existing.slice(0, mainIndex),
      ...existing.slice(mainIndex + 1),
    ];
  }

  return existing;
}

export async function getBoardById(
  projectId: string,
  boardId: string,
  ownerId: string,
): Promise<VisualBoard | null> {
  await assertProjectOwner(projectId, ownerId);

  const [board] = await db
    .select()
    .from(visualBoards)
    .where(
      and(eq(visualBoards.id, boardId), eq(visualBoards.projectId, projectId)),
    )
    .limit(1);

  return board ?? null;
}

export async function createBoard(
  projectId: string,
  ownerId: string,
  input: {
    title: string;
    boardType: VisualBoardType;
    engine?: VisualBoardEngine;
    actId?: string | null;
    canvasStateJson?: Record<string, unknown>;
  },
): Promise<VisualBoard> {
  await assertProjectOwner(projectId, ownerId);

  const engine = input.engine ?? resolveEngineForBoardType(input.boardType);

  const [created] = await db
    .insert(visualBoards)
    .values({
      projectId,
      title: input.title.trim(),
      boardType: input.boardType,
      engine,
      actId: input.actId ?? null,
      canvasStateJson: input.canvasStateJson ?? {},
    })
    .returning();

  return created!;
}

export async function updateBoard(
  projectId: string,
  boardId: string,
  ownerId: string,
  input: {
    title?: string;
    canvasStateJson?: Record<string, unknown>;
  },
): Promise<VisualBoard | null> {
  await assertProjectOwner(projectId, ownerId);

  const [updated] = await db
    .update(visualBoards)
    .set({
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.canvasStateJson !== undefined
        ? { canvasStateJson: input.canvasStateJson }
        : {}),
      updatedAt: new Date(),
    })
    .where(
      and(eq(visualBoards.id, boardId), eq(visualBoards.projectId, projectId)),
    )
    .returning();

  return updated ?? null;
}

export async function deleteBoard(
  projectId: string,
  boardId: string,
  ownerId: string,
): Promise<boolean> {
  await assertProjectOwner(projectId, ownerId);

  const deleted = await db
    .delete(visualBoards)
    .where(
      and(eq(visualBoards.id, boardId), eq(visualBoards.projectId, projectId)),
    )
    .returning({ id: visualBoards.id });

  return deleted.length > 0;
}

export async function listConspiracyLinks(
  projectId: string,
  boardId: string,
  ownerId: string,
): Promise<ConspiracyLink[]> {
  const board = await getBoardById(projectId, boardId, ownerId);
  if (!board) throw new Error("Board not found");

  return db
    .select()
    .from(conspiracyLinks)
    .where(eq(conspiracyLinks.boardId, boardId))
    .orderBy(asc(conspiracyLinks.createdAt));
}

export async function createConspiracyLink(
  projectId: string,
  boardId: string,
  ownerId: string,
  input: {
    sourceNodeId: string;
    targetNodeId: string;
    label: string;
    note?: string;
    visibility: ConspiracyVisibility;
    revealSceneId?: string | null;
  },
): Promise<ConspiracyLink> {
  const board = await getBoardById(projectId, boardId, ownerId);
  if (!board) throw new Error("Board not found");

  const [created] = await db
    .insert(conspiracyLinks)
    .values({
      boardId,
      sourceNodeId: input.sourceNodeId,
      targetNodeId: input.targetNodeId,
      label: input.label.trim(),
      note: input.note ?? null,
      visibility: input.visibility,
      revealSceneId: input.revealSceneId ?? null,
    })
    .returning();

  return created!;
}
