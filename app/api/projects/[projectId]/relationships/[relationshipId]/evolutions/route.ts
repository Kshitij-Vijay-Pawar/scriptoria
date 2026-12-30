import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  createRelationshipEvolution,
  listRelationshipEvolutions,
} from "@/lib/boards/board.service";
import { createRelationshipEvolutionSchema } from "@/lib/validators/boards";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string; relationshipId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, relationshipId } = await context.params;
    const evolutions = await listRelationshipEvolutions(
      projectId,
      relationshipId,
      user.id,
    );
    return NextResponse.json({ evolutions });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string; relationshipId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, relationshipId } = await context.params;
    const body = await request.json();
    const parsed = createRelationshipEvolutionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid relationship evolution payload",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const evolution = await createRelationshipEvolution(
      projectId,
      relationshipId,
      user.id,
      parsed.data,
    );
    return NextResponse.json({ evolution }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
