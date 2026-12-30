import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { projects, scenes, scripts } from "@/lib/db/schema";
import { sceneMetadataPatchSchema } from "@/lib/validators/trackers";

async function loadOwnedScene(sceneId: string, ownerId: string) {
  const rows = await db
    .select({ scene: scenes, ownerId: projects.ownerId })
    .from(scenes)
    .innerJoin(scripts, eq(scenes.scriptId, scripts.id))
    .innerJoin(projects, eq(scripts.projectId, projects.id))
    .where(eq(scenes.id, sceneId))
    .limit(1);

  const row = rows[0];
  if (!row || row.ownerId !== ownerId) return null;
  return row.scene;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ sceneId: string }> },
) {
  try {
    const session = await requireAuth();
    const { sceneId } = await context.params;
    const scene = await loadOwnedScene(sceneId, session.user.id);
    if (!scene) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }
    return NextResponse.json({
      id: scene.id,
      sceneNumber: scene.sceneNumber,
      heading: scene.heading,
      customTitle: scene.customTitle,
      timeOfDay: scene.timeOfDay,
      synopsis: scene.synopsis,
      objective: scene.objective,
      conflict: scene.conflict,
      emotionalTone: scene.emotionalTone,
      storyPurpose: scene.storyPurpose,
      importance: scene.importance,
      estimatedDurationSec: scene.estimatedDurationSec,
      status: scene.status,
      sceneNotes: scene.sceneNotes,
      soundMusicNotes: scene.soundMusicNotes,
      attachmentsJson: scene.attachmentsJson,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ sceneId: string }> },
) {
  try {
    const session = await requireAuth();
    const { sceneId } = await context.params;
    const scene = await loadOwnedScene(sceneId, session.user.id);
    if (!scene) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }

    const json = await req.json();
    const parsed = sceneMetadataPatchSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const [updated] = await db
      .update(scenes)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(scenes.id, sceneId))
      .returning();

    return NextResponse.json(updated);
  } catch (err) {
    return toErrorResponse(err);
  }
}
