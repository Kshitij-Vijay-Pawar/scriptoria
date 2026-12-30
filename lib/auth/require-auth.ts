import "server-only";
import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/server";
import { db } from "@/lib/db";
import {
  profiles,
  projectCollaborators,
  projects,
  type Profile,
  type Project,
  type ProjectAccessRole,
} from "@/lib/db/schema";
import { AuthGuardError } from "./errors";

export { AuthGuardError };

export interface AuthSessionUser {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
}

export interface AuthenticatedContext {
  user: AuthSessionUser;
  profile: Profile;
  session: Record<string, unknown>;
}

/**
 * Verifies the Neon Auth session from the HttpOnly cookie,
 * upserts the user's `profiles` row on first sign-in, and returns
 * `{ user, profile, session }`. Throws AuthGuardError(401) if unauthenticated.
 */
export async function requireAuth(): Promise<AuthenticatedContext> {
  const result = await auth.getSession();
  const data = result?.data;

  if (!data?.user?.id || !data?.user?.email || !data?.session) {
    throw new AuthGuardError("Unauthorized", 401);
  }

  const user: AuthSessionUser = {
    id: data.user.id,
    email: data.user.email,
    name: data.user.name ?? null,
    image: data.user.image ?? null,
  };

  const displayName =
    user.name?.trim() || user.email.split("@")[0] || "Writer";
  const randomSeed = crypto.randomBytes(6).toString("hex");
  const defaultAvatarUrl =
    user.image ??
    `https://api.dicebear.com/11.x/avataaars/svg?seed=${randomSeed}`;

  const [profile] = await db
    .insert(profiles)
    .values({
      id: user.id,
      email: user.email,
      displayName,
      avatarUrl: defaultAvatarUrl,
    })
    .onConflictDoUpdate({
      target: profiles.id,
      set: {
        email: user.email,
        updatedAt: new Date(),
      },
    })
    .returning();

  if (!profile) {
    throw new AuthGuardError("Failed to resolve user profile", 500);
  }

  return {
    user,
    profile,
    session: data.session as unknown as Record<string, unknown>,
  };
}

/**
 * Returns the authenticated user's ID if signed in, or null for anonymous visitors.
 */
export async function getOptionalUserId(): Promise<string | null> {
  try {
    const result = await auth.getSession();
    return result?.data?.user?.id ?? null;
  } catch {
    return null;
  }
}

const ROLE_RANK: Record<ProjectAccessRole, number> = {
  commenter: 1,
  editor: 2,
  owner: 3,
};

export interface ProjectAccessContext {
  project: Project;
  role: ProjectAccessRole;
}

/**
 * Resolves a user's access to `projectId` (owner or accepted collaborator).
 * Throws 404 if not found or no access, and 403 if role < `minRole`.
 */
export async function requireProjectRole(
  projectId: string,
  userId: string,
  minRole: ProjectAccessRole = "commenter",
): Promise<ProjectAccessContext> {
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);

  if (!project) {
    throw new AuthGuardError("Project not found", 404);
  }

  let role: ProjectAccessRole | null = null;
  if (project.ownerId === userId) {
    role = "owner";
  } else {
    const [collab] = await db
      .select({ role: projectCollaborators.role })
      .from(projectCollaborators)
      .where(
        and(
          eq(projectCollaborators.projectId, projectId),
          eq(projectCollaborators.userId, userId),
          eq(projectCollaborators.status, "accepted"),
        ),
      )
      .limit(1);
    if (collab) {
      role = collab.role;
    }
  }

  if (!role) {
    throw new AuthGuardError("Project not found", 404);
  }

  if (ROLE_RANK[role] < ROLE_RANK[minRole]) {
    throw new AuthGuardError(
      minRole === "owner"
        ? "Only the story owner can perform this action"
        : "Read-only collaborators cannot modify this story",
      403,
    );
  }

  return { project, role };
}

/**
 * Verifies that `projectId` exists and is accessible by `userId` (owner or accepted collaborator).
 */
export async function requireProjectAccess(
  projectId: string,
  userId: string,
  minRole: ProjectAccessRole = "commenter",
): Promise<Project> {
  const { project } = await requireProjectRole(projectId, userId, minRole);
  return project;
}
