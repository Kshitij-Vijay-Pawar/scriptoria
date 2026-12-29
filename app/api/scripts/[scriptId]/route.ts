import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import {
  getScriptTree,
  updateScriptMetadata,
} from "@/lib/screenplay/script.service";
import { updateScriptSchema } from "@/lib/validators/screenplay";

const uuidSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ scriptId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { scriptId } = await context.params;
    if (!uuidSchema.safeParse(scriptId).success) {
      return NextResponse.json({ error: "Script not found" }, { status: 404 });
    }

    const script = await getScriptTree(scriptId, user.id);
    return NextResponse.json({ script });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load script" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { scriptId } = await context.params;
    if (!uuidSchema.safeParse(scriptId).success) {
      return NextResponse.json({ error: "Script not found" }, { status: 404 });
    }

    const body: unknown = await request.json();
    const parsed = updateScriptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const script = await updateScriptMetadata(scriptId, user.id, parsed.data);
    return NextResponse.json({ script });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update script" },
      { status: 500 },
    );
  }
}
