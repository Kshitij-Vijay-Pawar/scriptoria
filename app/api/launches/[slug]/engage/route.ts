import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { toggleLaunchEngagement } from "@/lib/social/launch.service";

const engageSchema = z.object({
  type: z.enum(["like", "bookmark"]),
});

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { slug } = await context.params;
    const body: unknown = await request.json();
    const parsed = engageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid engagement type" },
        { status: 400 },
      );
    }

    const result = await toggleLaunchEngagement(
      slug,
      user.id,
      parsed.data.type,
    );
    if (!result) {
      return NextResponse.json({ error: "Script not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update engagement" },
      { status: 500 },
    );
  }
}
