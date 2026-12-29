import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import { runContinuityCheck } from "@/lib/ai/memory/continuity-check.service";
import { requireSceneAccess } from "@/lib/screenplay/scene.service";
import { continuityCheckRequestSchema } from "@/lib/validators/memory";

const uuidSchema = z.string().uuid();

type RouteContext = { params: Promise<{ projectId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = continuityCheckRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const scene = await requireSceneAccess(parsed.data.sceneId, user.id);
    const alerts = await runContinuityCheck(projectId, user.id, scene);

    return NextResponse.json({ alerts });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Continuity check failed" },
      { status: 500 },
    );
  }
}
