import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { reorderStoryboardFrames } from "@/lib/visuals/storyboard.service";
import { reorderFramesSchema } from "@/lib/validators/visuals";

const uuidSchema = z.string().uuid();

type RouteContext = { params: Promise<{ storyboardId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { storyboardId } = await context.params;
    if (!uuidSchema.safeParse(storyboardId).success) {
      return NextResponse.json(
        { error: "Storyboard not found" },
        { status: 404 },
      );
    }

    const body: unknown = await request.json();
    const parsed = reorderFramesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const frames = await reorderStoryboardFrames(
      storyboardId,
      user.id,
      parsed.data.orderedFrameIds,
    );
    return NextResponse.json({ frames });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to reorder frames" },
      { status: 500 },
    );
  }
}
