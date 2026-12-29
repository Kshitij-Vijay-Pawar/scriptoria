import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { restoreSceneVersion } from "@/lib/screenplay/scene-version.service";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ sceneId: string; versionId: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { sceneId, versionId } = await context.params;
    if (
      !uuidSchema.safeParse(sceneId).success ||
      !uuidSchema.safeParse(versionId).success
    ) {
      return NextResponse.json(
        { error: "Scene version not found" },
        { status: 404 },
      );
    }

    const scene = await restoreSceneVersion(sceneId, versionId, user.id);
    return NextResponse.json({ scene });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to restore scene version" },
      { status: 500 },
    );
  }
}
