import { NextResponse } from "next/server";
import { AuthGuardError, requireAuth } from "@/lib/auth/require-auth";
import {
  getUserFollowLists,
  updateProfile,
} from "@/lib/projects/profile.service";
import { updateProfileSchema } from "@/lib/validators/profile";

export async function GET() {
  try {
    const { user, profile } = await requireAuth();
    const { followers, following } = await getUserFollowLists(user.id);
    return NextResponse.json({ profile, followers, following });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load profile" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireAuth();
    const body: unknown = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const profile = await updateProfile(user.id, parsed.data);
    if (!profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    return NextResponse.json({ profile });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 },
    );
  }
}
