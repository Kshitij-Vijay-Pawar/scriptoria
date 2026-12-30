import { NextResponse } from "next/server";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireAuth } from "@/lib/auth/require-auth";
import { generateScreenplayPdf } from "@/lib/screenplay/pdf-export.service";
import { getScriptTree } from "@/lib/screenplay/script.service";
import { exportPdfSchema } from "@/lib/validators/screenplay";

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth();
    const body: unknown = await request.json();
    const parsed = exportPdfSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const script = await getScriptTree(parsed.data.scriptId, user.id);
    const pdfBytes = await generateScreenplayPdf(script, {
      includeTitlePage: parsed.data.includeTitlePage,
      includeSceneNumbers: parsed.data.includeSceneNumbers,
      includeNotes: parsed.data.includeNotes,
      includeHeadings: parsed.data.includeHeadings,
      includeShots: parsed.data.includeShots,
      includeTransitions: parsed.data.includeTransitions,
      includeParentheticals: parsed.data.includeParentheticals,
    });

    const safeFileName = script.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "screenplay";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFileName}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to export screenplay PDF" },
      { status: 500 },
    );
  }
}
