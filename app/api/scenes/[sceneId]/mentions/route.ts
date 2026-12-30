import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { syncSceneMentions } from "@/lib/mentions/mentions.service";
import { syncSceneMentionsSchema } from "@/lib/validators/mentions";

export async function PUT(
  request: Request,
  context: { params: Promise<{ sceneId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { sceneId } = await context.params;
    const body = await request.json();
    const parsed = syncSceneMentionsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid mentions payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const result = await syncSceneMentions(
      sceneId,
      user.id,
      parsed.data.mentions,
    );
    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
