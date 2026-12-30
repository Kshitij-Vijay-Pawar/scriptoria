import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import {
  listScriptCommits,
  pushScriptCommit,
} from "@/lib/versioning/script-commit.service";
import { pushCommitSchema } from "@/lib/validators/versioning";

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const commits = await listScriptCommits(projectId, session.user.id);
    if (!commits) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ commits });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const json = await req.json();
    const parsed = pushCommitSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const created = await pushScriptCommit(
      projectId,
      session.user.id,
      parsed.data,
    );
    if (!created) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
