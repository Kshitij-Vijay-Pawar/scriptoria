import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import {
  deleteRelationship,
  updateRelationship,
} from "@/lib/story-bible/character.service";
import { updateRelationshipSchema } from "@/lib/validators/story-bible";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ projectId: string; relationshipId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, relationshipId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(relationshipId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = updateRelationshipSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const relationship = await updateRelationship(
      projectId,
      relationshipId,
      parsed.data,
    );
    if (!relationship) {
      return NextResponse.json({ error: "Relationship not found" }, { status: 404 });
    }
    return NextResponse.json({ relationship });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update relationship" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, relationshipId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(relationshipId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const deleted = await deleteRelationship(projectId, relationshipId);
    if (!deleted) {
      return NextResponse.json({ error: "Relationship not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete relationship" }, { status: 500 });
  }
}
