import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { deleteIdea, updateIdea } from "@/lib/workspace/idea-inbox.service";
import { updateIdeaSchema } from "@/lib/validators/mentions";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string; ideaId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, ideaId } = await context.params;
    const body = await request.json();
    const parsed = updateIdeaSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const idea = await updateIdea(projectId, ideaId, user.id, parsed.data);
    if (!idea) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }
    return NextResponse.json({ idea });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ projectId: string; ideaId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId, ideaId } = await context.params;
    const deleted = await deleteIdea(projectId, ideaId, user.id);
    if (!deleted) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
