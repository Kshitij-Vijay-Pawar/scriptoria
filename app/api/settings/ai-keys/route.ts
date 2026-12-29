import { NextResponse } from "next/server";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import {
  listUserApiKeys,
  saveUserApiKey,
} from "@/lib/ai/byok/key-vault.service";
import { createApiKeySchema } from "@/lib/validators/v2";

export async function GET() {
  try {
    const { user } = await requireAuth();
    const keys = await listUserApiKeys(user.id);
    return NextResponse.json({ keys });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load API keys" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth();
    const body: unknown = await request.json();
    const parsed = createApiKeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const key = await saveUserApiKey(user.id, parsed.data);
    return NextResponse.json({ key }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to save API key" },
      { status: 500 },
    );
  }
}
