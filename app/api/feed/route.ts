import { NextResponse } from "next/server";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { createFeedPost, listFeedPosts } from "@/lib/social/launch.service";
import { createFeedPostSchema } from "@/lib/validators/v2";

export async function GET() {
  try {
    const posts = await listFeedPosts(30);
    return NextResponse.json({ posts });
  } catch {
    return NextResponse.json(
      { error: "Failed to load feed" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth();
    const body: unknown = await request.json();
    const parsed = createFeedPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const post = await createFeedPost(user.id, parsed.data);
    return NextResponse.json({ post }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create post" },
      { status: 500 },
    );
  }
}
