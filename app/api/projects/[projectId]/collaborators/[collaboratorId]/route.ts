import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthGuardError,
  requireAuth,
  requireProjectAccess,
} from "@/lib/auth/require-auth";
import {
  removeCollaborator,
  updateCollaboratorRole,
} from "@/lib/collaboration/collaboration.service";

const uuidSchema = z.string().uuid();
const patchSchema = z.object({
  role: z.enum(["commenter", "editor"]),
});

type RouteContext = {
  params: Promise<{ projectId: string; collaboratorId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, collaboratorId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(collaboratorId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id, "owner");

    const body: unknown = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const collaborator = await updateCollaboratorRole(
      projectId,
      collaboratorId,
      parsed.data.role,
    );
    return NextResponse.json({ collaborator });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update role" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, collaboratorId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(collaboratorId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id, "owner");

    await removeCollaborator(projectId, collaboratorId);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to remove collaborator" },
      { status: 500 },
    );
  }
}
