import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { deleteWorldEntry } from "@/lib/story/trackers.service";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ projectId: string; entryId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId, entryId } = await context.params;
    const ok = await deleteWorldEntry(projectId, session.user.id, entryId);
    if (!ok) {
      return NextResponse.json({ error: "World entry not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
