import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { globalProjectSearch } from "@/lib/mentions/mentions.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";

    const results = await globalProjectSearch(projectId, user.id, q);
    return NextResponse.json({ results });
  } catch (error) {
    return toErrorResponse(error);
  }
}
