import "server-only";
import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  projectCollaborators,
  projects,
  type Project,
  type ProjectAccessRole,
} from "@/lib/db/schema";
import { requireProjectAccess } from "@/lib/auth/require-auth";
import type {
  CreateProjectInput,
  ListProjectsQuery,
  UpdateProjectInput,
} from "@/lib/validators/project";

export type ProjectWithRole = Project & {
  accessRole: ProjectAccessRole;
};

export async function listProjects(
  userId: string,
  query: ListProjectsQuery = {},
): Promise<ProjectWithRole[]> {
  const collabRows = await db
    .select({
      projectId: projectCollaborators.projectId,
      role: projectCollaborators.role,
    })
    .from(projectCollaborators)
    .where(
      and(
        eq(projectCollaborators.userId, userId),
        eq(projectCollaborators.status, "accepted"),
      ),
    );

  const collabRoleByProject = new Map<string, ProjectAccessRole>();
  for (const row of collabRows) {
    collabRoleByProject.set(row.projectId, row.role);
  }
  const sharedIds = Array.from(collabRoleByProject.keys());

  const accessCond =
    sharedIds.length > 0
      ? or(eq(projects.ownerId, userId), inArray(projects.id, sharedIds))
      : eq(projects.ownerId, userId);

  const conditions = [accessCond!];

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

  const rows = await db
    .select()
    .from(projects)
    .where(and(...conditions))
    .orderBy(desc(projects.updatedAt));

  return rows.map((p) => ({
    ...p,
    accessRole:
      p.ownerId === userId
        ? "owner"
        : (collabRoleByProject.get(p.id) ?? "commenter"),
  }));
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
  userId: string,
  projectId: string,
): Promise<Project | null> {
  try {
    return await requireProjectAccess(projectId, userId, "commenter");
  } catch {
    return null;
  }
}

export async function updateProject(
  userId: string,
  projectId: string,
  input: UpdateProjectInput,
): Promise<Project | null> {
  await requireProjectAccess(projectId, userId, "editor");
  const [updated] = await db
    .update(projects)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(projects.id, projectId))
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
