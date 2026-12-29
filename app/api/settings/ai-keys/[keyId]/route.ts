import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { revokeUserApiKey } from "@/lib/ai/byok/key-vault.service";

const uuidSchema = z.string().uuid();

type RouteContext = { params: Promise<{ keyId: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireAuth();
    const { keyId } = await context.params;
    if (!uuidSchema.safeParse(keyId).success) {
      return NextResponse.json({ error: "Key not found" }, { status: 404 });
    }

    const deleted = await revokeUserApiKey(user.id, keyId);
    if (!deleted) {
      return NextResponse.json({ error: "Key not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to revoke API key" },
      { status: 500 },
    );
  }
}
