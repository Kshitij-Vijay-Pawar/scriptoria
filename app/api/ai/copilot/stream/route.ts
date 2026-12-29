import { NextResponse } from "next/server";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import { createCopilotStream } from "@/lib/ai/generation/screenplay-generation.service";
import { checkRateLimit } from "@/lib/redis/rate-limit";
import { copilotStreamRequestSchema } from "@/lib/validators/ai";

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth();

    const rate = await checkRateLimit({
      key: `ai:copilot:${user.id}`,
      limit: 20,
      windowSeconds: 60,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "AI rate limit reached. Please wait a moment and try again." },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000)),
            ),
          },
        },
      );
    }

    const body: unknown = await request.json();
    const parsed = copilotStreamRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    await requireProjectAccess(parsed.data.projectId, user.id);

    const { conversationId, stream } = await createCopilotStream({
      userId: user.id,
      input: parsed.data,
      signal: request.signal,
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Conversation-Id": conversationId,
      },
    });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI Copilot failed" },
      { status: 500 },
    );
  }
}
