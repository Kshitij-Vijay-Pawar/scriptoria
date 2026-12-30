import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { createAct } from "@/lib/screenplay/script.service";
import { createActSchema } from "@/lib/validators/screenplay";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ scriptId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { scriptId } = await context.params;
    if (!uuidSchema.safeParse(scriptId).success) {
      return NextResponse.json({ error: "Script not found" }, { status: 404 });
    }

    const body: unknown = await request.json().catch(() => ({}));
    const parsed = createActSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const act = await createAct(scriptId, user.id, parsed.data);
    return NextResponse.json({ act }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create act" },
      { status: 500 },
    );
  }
}
