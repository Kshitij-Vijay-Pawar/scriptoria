import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { testAiKeySchema } from "@/lib/validators/versioning";

export async function POST(req: Request) {
  try {
    await requireAuth();
    const json = await req.json();
    const parsed = testAiKeySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { provider, apiKey } = parsed.data;
    const prefixOk =
      provider === "openai"
        ? apiKey.startsWith("sk-")
        : provider === "anthropic"
          ? apiKey.startsWith("sk-ant-")
          : apiKey.length >= 12;

    if (!prefixOk) {
      return NextResponse.json(
        {
          ok: false,
          message: `Key format does not match expected ${provider} format.`,
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      provider,
      keyLast4: apiKey.slice(-4),
      message: `${provider.toUpperCase()} key format verified and ready to use.`,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
