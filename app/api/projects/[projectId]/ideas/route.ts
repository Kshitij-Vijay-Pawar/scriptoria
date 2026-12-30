import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { createIdea, listIdeas } from "@/lib/workspace/idea-inbox.service";
import { createIdeaSchema } from "@/lib/validators/mentions";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    const ideas = await listIdeas(projectId, user.id);
    return NextResponse.json({ ideas });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    const body = await request.json();
    const parsed = createIdeaSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid idea payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const idea = await createIdea(projectId, user.id, parsed.data);
    return NextResponse.json({ idea }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
