import "server-only";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { profiles, projects, type Profile, type Project } from "@/lib/db/schema";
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

  const [profile] = await db
    .insert(profiles)
    .values({
      id: user.id,
      email: user.email,
      displayName,
      avatarUrl: user.image ?? null,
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
 * Verifies that `projectId` exists and is owned by `userId`.
 * Returns 404 when not found or not owned to avoid leaking project existence.
 */
export async function requireProjectAccess(
  projectId: string,
  userId: string,
): Promise<Project> {
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, userId)))
    .limit(1);

  if (!project) {
    throw new AuthGuardError("Project not found", 404);
  }

  return project;
}
