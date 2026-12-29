import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import { deleteProp, updateProp } from "@/lib/story-bible/location.service";
import { updatePropSchema } from "@/lib/validators/story-bible";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ projectId: string; propId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, propId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(propId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = updatePropSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const prop = await updateProp(projectId, propId, parsed.data);
    if (!prop) {
      return NextResponse.json({ error: "Prop not found" }, { status: 404 });
    }
    return NextResponse.json({ prop });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update prop" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId, propId } = await context.params;
    if (
      !uuidSchema.safeParse(projectId).success ||
      !uuidSchema.safeParse(propId).success
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const deleted = await deleteProp(projectId, propId);
    if (!deleted) {
      return NextResponse.json({ error: "Prop not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete prop" }, { status: 500 });
  }
}
