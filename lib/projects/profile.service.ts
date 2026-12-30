import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { AuthGuardError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { profiles, userFollows, type Profile } from "@/lib/db/schema";
import type { UpdateProfileInput } from "@/lib/validators/profile";

export async function getProfileById(userId: string): Promise<Profile | null> {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);

  return profile ?? null;
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<Profile | null> {
  const normalizedHandle =
    input.handle === undefined
      ? undefined
      : input.handle === null || input.handle === ""
        ? null
        : input.handle.replace(/^@/, "").toLowerCase();

  if (normalizedHandle) {
    const RESERVED = new Set([
      "studio",
      "feed",
      "login",
      "register",
      "settings",
      "api",
      "launch",
      "admin",
      "support",
      "help",
      "about",
      "forgot-password",
      "reset-password",
    ]);
    if (RESERVED.has(normalizedHandle)) {
      throw new AuthGuardError(
        `Username @${normalizedHandle} is reserved. Please choose another.`,
        400,
      );
    }

    const [existing] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(
        and(eq(profiles.handle, normalizedHandle), ne(profiles.id, userId)),
      )
      .limit(1);

    if (existing) {
      throw new AuthGuardError(
        `Username @${normalizedHandle} is already taken. Please choose another.`,
        409,
      );
    }
  }

  const [updated] = await db
    .update(profiles)
    .set({
      ...(input.displayName !== undefined
        ? { displayName: input.displayName }
        : {}),
      ...(normalizedHandle !== undefined ? { handle: normalizedHandle } : {}),
      ...(input.bio !== undefined ? { bio: input.bio || null } : {}),
      ...(input.websiteUrl !== undefined
        ? { websiteUrl: input.websiteUrl || null }
        : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
      ...(input.preferredTheme !== undefined
        ? { preferredTheme: input.preferredTheme }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, userId))
    .returning();

  return updated ?? null;
}

export interface SocialUserSummary {
  id: string;
  displayName: string;
  handle: string | null;
  bio: string | null;
  avatarUrl: string | null;
}

export async function getUserFollowLists(userId: string): Promise<{
  followers: SocialUserSummary[];
  following: SocialUserSummary[];
}> {
  const [followers, following] = await Promise.all([
    db
      .select({
        id: profiles.id,
        displayName: profiles.displayName,
        handle: profiles.handle,
        bio: profiles.bio,
        avatarUrl: profiles.avatarUrl,
      })
      .from(userFollows)
      .innerJoin(profiles, eq(userFollows.followerId, profiles.id))
      .where(eq(userFollows.followingId, userId)),
    db
      .select({
        id: profiles.id,
        displayName: profiles.displayName,
        handle: profiles.handle,
        bio: profiles.bio,
        avatarUrl: profiles.avatarUrl,
      })
      .from(userFollows)
      .innerJoin(profiles, eq(userFollows.followingId, profiles.id))
      .where(eq(userFollows.followerId, userId)),
  ]);

  return { followers, following };
}
