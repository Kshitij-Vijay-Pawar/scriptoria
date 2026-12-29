import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles, type Profile } from "@/lib/db/schema";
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
  const [updated] = await db
    .update(profiles)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, userId))
    .returning();

  return updated ?? null;
}
