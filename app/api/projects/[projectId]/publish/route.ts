import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthGuardError,
  requireAuth,
  requireProjectAccess,
} from "@/lib/auth/require-auth";
import {
  getProjectPublishStatus,
  setProjectPublishStatus,
} from "@/lib/social/launch.service";

const uuidSchema = z.string().uuid();
const publishBodySchema = z.object({
  visibility: z.enum(["private", "read_only", "free_to_film"]),
});

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const status = await getProjectPublishStatus(projectId);
    return NextResponse.json(status);
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load publishing settings" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = publishBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const result = await setProjectPublishStatus(
      user.id,
      projectId,
      parsed.data.visibility,
    );
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update publishing settings",
      },
      { status: 500 },
    );
  }
}
