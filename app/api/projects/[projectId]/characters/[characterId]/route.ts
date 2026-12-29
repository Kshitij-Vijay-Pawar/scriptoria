import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import {
  deleteCharacter,
  updateCharacter,
} from "@/lib/story-bible/character.service";
import { updateCharacterSchema } from "@/lib/validators/story-bible";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ projectId: string; characterId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, characterId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(characterId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = updateCharacterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const character = await updateCharacter(projectId, characterId, parsed.data);
    if (!character) {
      return NextResponse.json({ error: "Character not found" }, { status: 404 });
    }
    return NextResponse.json({ character });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update character" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, characterId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(characterId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const deleted = await deleteCharacter(projectId, characterId);
    if (!deleted) {
      return NextResponse.json({ error: "Character not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete character" }, { status: 500 });
  }
}
