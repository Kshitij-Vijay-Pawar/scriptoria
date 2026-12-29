import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { reorderScenes } from "@/lib/screenplay/scene.service";
import { reorderScenesSchema } from "@/lib/validators/screenplay";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ scriptId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { scriptId } = await context.params;
    if (!uuidSchema.safeParse(scriptId).success) {
      return NextResponse.json({ error: "Script not found" }, { status: 404 });
    }

    const body: unknown = await request.json();
    const parsed = reorderScenesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const scenes = await reorderScenes(scriptId, user.id, parsed.data);
    return NextResponse.json({ scenes });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to reorder scenes" },
      { status: 500 },
    );
  }
}
