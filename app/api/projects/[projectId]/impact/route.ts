import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { runStoryChangeImpact } from "@/lib/story/impact.service";
import { impactAnalysisRequestSchema } from "@/lib/validators/trackers";

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const json = await req.json();
    const parsed = impactAnalysisRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const result = await runStoryChangeImpact(
      projectId,
      session.user.id,
      parsed.data,
    );
    if (!result) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
