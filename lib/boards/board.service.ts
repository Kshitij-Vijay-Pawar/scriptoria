import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  characterRelationships,
  conspiracyLinks,
  projects,
  relationshipEvolutions,
  visualBoards,
  type ConspiracyLink,
  type ConspiracyVisibility,
  type ExtendedRelationshipType,
  type RelationshipEvolution,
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

  return db
    .select()
    .from(visualBoards)
    .where(eq(visualBoards.projectId, projectId))
    .orderBy(desc(visualBoards.updatedAt));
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

export async function listRelationshipEvolutions(
  projectId: string,
  relationshipId: string,
  ownerId: string,
): Promise<RelationshipEvolution[]> {
  await assertProjectOwner(projectId, ownerId);

  const [rel] = await db
    .select({ id: characterRelationships.id })
    .from(characterRelationships)
    .where(
      and(
        eq(characterRelationships.id, relationshipId),
        eq(characterRelationships.projectId, projectId),
      ),
    )
    .limit(1);

  if (!rel) throw new Error("Relationship not found");

  return db
    .select()
    .from(relationshipEvolutions)
    .where(eq(relationshipEvolutions.relationshipId, relationshipId))
    .orderBy(asc(relationshipEvolutions.sortOrder));
}

export async function createRelationshipEvolution(
  projectId: string,
  relationshipId: string,
  ownerId: string,
  input: {
    actOrSceneRef: string;
    relationshipType: ExtendedRelationshipType;
    emotionalStatus: string;
    isSecret: boolean;
    notes?: string;
    sortOrder: number;
  },
): Promise<RelationshipEvolution> {
  await assertProjectOwner(projectId, ownerId);

  const [rel] = await db
    .select({ id: characterRelationships.id })
    .from(characterRelationships)
    .where(
      and(
        eq(characterRelationships.id, relationshipId),
        eq(characterRelationships.projectId, projectId),
      ),
    )
    .limit(1);

  if (!rel) throw new Error("Relationship not found");

  const [created] = await db
    .insert(relationshipEvolutions)
    .values({
      relationshipId,
      actOrSceneRef: input.actOrSceneRef.trim(),
      relationshipType: input.relationshipType,
      emotionalStatus: input.emotionalStatus.trim(),
      isSecret: input.isSecret,
      notes: input.notes ?? null,
      sortOrder: input.sortOrder,
    })
    .returning();

  return created!;
}
