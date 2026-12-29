import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { generateFdx } from "@/lib/export/fdx-export.service";
import { checkRateLimit } from "@/lib/redis/rate-limit";
import { getScriptTree } from "@/lib/screenplay/script.service";

const exportRequestSchema = z.object({
  scriptId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth();

    const rate = await checkRateLimit({
      key: `export:fdx:${user.id}`,
      limit: 30,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Export rate limit reached. Try again shortly." },
        { status: 429 },
      );
    }

    const body: unknown = await request.json();
    const parsed = exportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const script = await getScriptTree(parsed.data.scriptId, user.id);
    const fdx = generateFdx(script);
    const safeFileName =
      script.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "screenplay";

    return new NextResponse(fdx, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFileName}.fdx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to export Final Draft (.fdx) file" },
      { status: 500 },
    );
  }
}
