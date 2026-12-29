import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { requireSceneAccess } from "@/lib/screenplay/scene.service";
import { getSceneLinkedEntities } from "@/lib/story-bible/scene-linking.service";

const uuidSchema = z.string().uuid();

type RouteContext = { params: Promise<{ sceneId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { sceneId } = await context.params;
    if (!uuidSchema.safeParse(sceneId).success) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }
    await requireSceneAccess(sceneId, user.id);

    const links = await getSceneLinkedEntities(sceneId);
    return NextResponse.json(links);
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load scene links" },
      { status: 500 },
    );
  }
}
