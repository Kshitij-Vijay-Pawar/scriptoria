import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import {
  deleteScene,
  requireSceneAccess,
  updateSceneWithLock,
} from "@/lib/screenplay/scene.service";
import { updateSceneSchema } from "@/lib/validators/screenplay";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ sceneId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { sceneId } = await context.params;
    if (!uuidSchema.safeParse(sceneId).success) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }

    const scene = await requireSceneAccess(sceneId, user.id);
    return NextResponse.json({ scene });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load scene" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { sceneId } = await context.params;
    if (!uuidSchema.safeParse(sceneId).success) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }

    const body: unknown = await request.json();
    const parsed = updateSceneSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const result = await updateSceneWithLock(sceneId, user.id, parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: "Version conflict", latest: result.latest },
        { status: 409 },
      );
    }

    return NextResponse.json({ scene: result.scene });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to save scene" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { sceneId } = await context.params;
    if (!uuidSchema.safeParse(sceneId).success) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }

    const deleted = await deleteScene(sceneId, user.id);
    if (!deleted) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to delete scene" },
      { status: 500 },
    );
  }
}
