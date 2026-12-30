import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { testAiKeySchema } from "@/lib/validators/versioning";
import { validateProviderApiKey } from "@/lib/ai/byok/validate-key";

export async function POST(req: Request) {
  try {
    await requireAuth();
    const json = await req.json();
    const parsed = testAiKeySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "Invalid API key details." },
        { status: 400 },
      );
    }

    const { provider, apiKey, baseUrl } = parsed.data;
    const validation = await validateProviderApiKey({
      provider,
      apiKey,
      baseUrl: baseUrl || null,
    });

    if (!validation.ok) {
      return NextResponse.json(
        { ok: false, message: validation.message },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      provider,
      keyLast4: apiKey.slice(-4),
      message: validation.message,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
