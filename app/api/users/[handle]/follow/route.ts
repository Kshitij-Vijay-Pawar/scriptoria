import { NextResponse } from "next/server";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { toggleFollowWriter } from "@/lib/social/launch.service";

type RouteContext = { params: Promise<{ handle: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { handle: rawHandle } = await context.params;
    const handle = decodeURIComponent(rawHandle).replace(/^@/, "");

    const result = await toggleFollowWriter(handle, user.id);
    if (!result) {
      return NextResponse.json({ error: "Writer not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update follow status",
      },
      { status: 400 },
    );
  }
}
