import { NextResponse } from "next/server";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { listUserApiKeys } from "@/lib/ai/byok/key-vault.service";

export async function GET() {
  try {
    const { user } = await requireAuth();
    const keys = await listUserApiKeys(user.id);
    const activeKeys = keys.filter((k) => k.isActive);
    const hasServerGemini = Boolean(process.env.GEMINI_API_KEY?.trim());

    const configured = activeKeys.length > 0 || hasServerGemini;
    const providers = Array.from(
      new Set([
        ...activeKeys.map((k) => k.provider),
        ...(hasServerGemini ? ["gemini"] : []),
      ]),
    );

    return NextResponse.json({
      configured,
      providers,
      source:
        activeKeys.length > 0 ? "byok" : hasServerGemini ? "env" : "none",
    });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { configured: false, providers: [], source: "none" },
      { status: 200 },
    );
  }
}
