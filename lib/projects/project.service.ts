import "server-only";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, type Project } from "@/lib/db/schema";
import type {
  CreateProjectInput,
  ListProjectsQuery,
  UpdateProjectInput,
} from "@/lib/validators/project";

export async function listProjects(
  ownerId: string,
  query: ListProjectsQuery = {},
): Promise<Project[]> {
  const conditions = [eq(projects.ownerId, ownerId)];

  if (query.status) {
    conditions.push(eq(projects.status, query.status));
  }

  if (query.search) {
    const pattern = `%${query.search}%`;
    const searchCond = or(
      ilike(projects.title, pattern),
      ilike(projects.logline, pattern),
      ilike(projects.genre, pattern),
    );
    if (searchCond) {
      conditions.push(searchCond);
    }
  }

  return db
    .select()
    .from(projects)
    .where(and(...conditions))
    .orderBy(desc(projects.updatedAt));
}

export async function createProject(
  ownerId: string,
  input: CreateProjectInput,
): Promise<Project> {
  const [created] = await db
    .insert(projects)
    .values({
      ownerId,
      title: input.title,
      logline: input.logline ? input.logline : null,
      genre: input.genre ? input.genre : null,
      format: input.format,
      status: "active",
    })
    .returning();

  if (!created) {
    throw new Error("Failed to create project");
  }

  return created;
}

export async function getProjectById(
  ownerId: string,
  projectId: string,
): Promise<Project | null> {
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, ownerId)))
    .limit(1);

  return project ?? null;
}

export async function updateProject(
  ownerId: string,
  projectId: string,
  input: UpdateProjectInput,
): Promise<Project | null> {
  const [updated] = await db
    .update(projects)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, ownerId)))
    .returning();

  return updated ?? null;
}

export async function archiveProject(
  ownerId: string,
  projectId: string,
): Promise<Project | null> {
  return updateProject(ownerId, projectId, { status: "archived" });
}

export async function deleteProject(
  ownerId: string,
  projectId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, ownerId)))
    .returning({ id: projects.id });

  return deleted.length > 0;
}
