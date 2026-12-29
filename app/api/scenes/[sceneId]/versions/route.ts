import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import {
  createSceneVersion,
  listSceneVersions,
} from "@/lib/screenplay/scene-version.service";
import { createSceneVersionSchema } from "@/lib/validators/screenplay";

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

    const versions = await listSceneVersions(sceneId, user.id);
    return NextResponse.json({ versions });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load versions" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { sceneId } = await context.params;
    if (!uuidSchema.safeParse(sceneId).success) {
      return NextResponse.json({ error: "Scene not found" }, { status: 404 });
    }

    const body: unknown = await request.json().catch(() => ({}));
    const parsed = createSceneVersionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const version = await createSceneVersion(
      sceneId,
      user.id,
      parsed.data.reason,
    );
    return NextResponse.json({ version }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create version snapshot" },
      { status: 500 },
    );
  }
}
