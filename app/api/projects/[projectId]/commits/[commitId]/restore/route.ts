import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { restoreScriptCommit } from "@/lib/versioning/script-commit.service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ projectId: string; commitId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId, commitId } = await context.params;
    const restored = await restoreScriptCommit(
      projectId,
      session.user.id,
      commitId,
    );
    if (!restored) {
      return NextResponse.json({ error: "Commit not found" }, { status: 404 });
    }
    return NextResponse.json(restored, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
