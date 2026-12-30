import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { requireAuth } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { characters, locations, scenes, scripts } from "@/lib/db/schema";
import { getProjectById } from "@/lib/projects/project.service";
import { extendedExportRequestSchema } from "@/lib/validators/production";
import {
  exportScreenplayToDocxXml,
  exportScreenplayToTxt,
  generateCharacterBiblePdf,
  generateCompleteMovieBiblePdf,
  generateLocationBiblePdf,
} from "@/lib/export/extended-export.service";

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const session = await requireAuth();
    const { projectId } = await context.params;
    const project = await getProjectById(session.user.id, projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const json = await req.json();
    const parsed = extendedExportRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const safeSlug =
      project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "scriptoria";

    if (parsed.data.format === "txt" || parsed.data.format === "docx") {
      const projectScripts = await db
        .select({ id: scripts.id })
        .from(scripts)
        .where(eq(scripts.projectId, projectId));
      const scriptIds = projectScripts.map((s) => s.id);
      const projectScenes =
        scriptIds.length > 0
          ? await db
              .select()
              .from(scenes)
              .where(inArray(scenes.scriptId, scriptIds))
              .orderBy(asc(scenes.orderIndex))
          : [];

      if (parsed.data.format === "txt") {
        const text = exportScreenplayToTxt(project.title, projectScenes);
        return new NextResponse(text, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": `attachment; filename="${safeSlug}.txt"`,
          },
        });
      }

      const xml = exportScreenplayToDocxXml(project.title, projectScenes);
      return new NextResponse(xml, {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${safeSlug}.docx"`,
        },
      });
    }

    const [projectChars, projectLocs] = await Promise.all([
      db
        .select()
        .from(characters)
        .where(eq(characters.projectId, projectId))
        .orderBy(asc(characters.name)),
      db
        .select()
        .from(locations)
        .where(eq(locations.projectId, projectId))
        .orderBy(asc(locations.name)),
    ]);

    let pdfBytes: Uint8Array;
    let filename = `${safeSlug}-bible.pdf`;

    if (parsed.data.format === "character_bible_pdf") {
      pdfBytes = await generateCharacterBiblePdf(project.title, projectChars);
      filename = `${safeSlug}-character-bible.pdf`;
    } else if (parsed.data.format === "location_bible_pdf") {
      pdfBytes = await generateLocationBiblePdf(project.title, projectLocs);
      filename = `${safeSlug}-location-bible.pdf`;
    } else {
      pdfBytes = await generateCompleteMovieBiblePdf({
        projectTitle: project.title,
        logline: project.logline,
        characters: projectChars,
        locations: projectLocs,
      });
      filename = `${safeSlug}-movie-bible.pdf`;
    }

    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
