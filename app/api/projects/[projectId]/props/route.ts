import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import { createProp, listProps } from "@/lib/story-bible/location.service";
import { createPropSchema } from "@/lib/validators/story-bible";

const uuidSchema = z.string().uuid();

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const props = await listProps(projectId);
    return NextResponse.json({ props });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load props" }, { status: 500 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { projectId } = await context.params;
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    await requireProjectAccess(projectId, user.id);

    const body: unknown = await request.json();
    const parsed = createPropSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const prop = await createProp(projectId, parsed.data);
    return NextResponse.json({ prop }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create prop" }, { status: 500 });
  }
}
