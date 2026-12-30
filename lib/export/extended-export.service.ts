import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface ExportSceneInput {
  sceneNumber: string | null;
  heading: string;
  screenplayBlocks?: Record<string, unknown> | null;
}

export interface BibleCharacterInput {
  name: string;
  role: string;
  logline?: string | null;
  bio?: string | null;
  arc?: string | null;
  motivation?: string | null;
}

export interface BibleLocationInput {
  name: string;
  interiorExterior: string;
  description?: string | null;
  atmosphereNotes?: string | null;
}

export function exportScreenplayToTxt(
  title: string,
  scenes: ExportSceneInput[],
): string {
  const lines: string[] = [title.toUpperCase(), "=".repeat(title.length), ""];

  for (const scene of scenes) {
    lines.push(scene.heading.toUpperCase());
    lines.push("");
    const content = (
      scene.screenplayBlocks as {
        content?: Array<{ type?: string; content?: Array<{ text?: string }> }>;
      } | null
    )?.content;
    if (Array.isArray(content)) {
      for (const node of content) {
        const text = Array.isArray(node.content)
          ? node.content.map((c) => c?.text ?? "").join("").trim()
          : "";
        if (!text) continue;
        if (node.type === "character") {
          lines.push(`                    ${text.toUpperCase()}`);
        } else if (node.type === "dialogue") {
          lines.push(`          ${text}`);
        } else if (node.type === "parenthetical") {
          lines.push(`               ${text}`);
        } else {
          lines.push(text);
        }
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/**
 * Generates a WordprocessingML XML document (.doc/.docx-compatible XML)
 * preserving screenplay headings and paragraphs.
 */
export function exportScreenplayToDocxXml(
  title: string,
  scenes: ExportSceneInput[],
): string {
  const txt = exportScreenplayToTxt(title, scenes);
  const paragraphs = txt
    .split("\n")
    .map(
      (line) =>
        `<w:p><w:r><w:rPr><w:rFonts w:ascii="Courier Prime" w:hAnsi="Courier Prime"/></w:rPr><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`,
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${paragraphs}</w:body>
</w:document>`;
}

function sanitizeWinAnsi(value: string): string {
  return value
    .replace(/[\u2014]/g, "--")
    .replace(/[\u2013]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export async function generateBiblePdfBytes(params: {
  title: string;
  subtitle: string;
  sections: Array<{ heading: string; lines: string[] }>;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage([612, 792]);
  let y = 730;

  page.drawText(sanitizeWinAnsi(params.title) || "Screenplay Bible", {
    x: 54,
    y,
    size: 20,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 24;
  page.drawText(sanitizeWinAnsi(params.subtitle), {
    x: 54,
    y,
    size: 11,
    font: fontRegular,
    color: rgb(0.35, 0.35, 0.35),
  });
  y -= 32;

  for (const section of params.sections) {
    if (y < 90) {
      page = doc.addPage([612, 792]);
      y = 730;
    }
    page.drawText(sanitizeWinAnsi(section.heading), {
      x: 54,
      y,
      size: 13,
      font: fontBold,
      color: rgb(0.12, 0.23, 0.37),
    });
    y -= 18;

    for (const line of section.lines) {
      const safeLine = sanitizeWinAnsi(line);
      if (!safeLine) continue;
      if (y < 70) {
        page = doc.addPage([612, 792]);
        y = 730;
      }
      page.drawText(safeLine.slice(0, 95), {
        x: 62,
        y,
        size: 10,
        font: fontRegular,
        color: rgb(0.15, 0.15, 0.15),
      });
      y -= 14;
    }
    y -= 10;
  }

  return doc.save();
}

export async function generateCharacterBiblePdf(
  projectTitle: string,
  characters: BibleCharacterInput[],
): Promise<Uint8Array> {
  return generateBiblePdfBytes({
    title: `${projectTitle} — Character Bible`,
    subtitle: `${characters.length} character profile(s)`,
    sections: characters.map((c) => ({
      heading: `${c.name} (${c.role})`,
      lines: [
        c.logline ? `Logline: ${c.logline}` : "",
        c.motivation ? `Motivation: ${c.motivation}` : "",
        c.arc ? `Arc: ${c.arc}` : "",
        c.bio ? `Bio: ${c.bio}` : "",
      ].filter(Boolean),
    })),
  });
}

export async function generateLocationBiblePdf(
  projectTitle: string,
  locations: BibleLocationInput[],
): Promise<Uint8Array> {
  return generateBiblePdfBytes({
    title: `${projectTitle} — Location Bible`,
    subtitle: `${locations.length} location(s)`,
    sections: locations.map((l) => ({
      heading: `${l.interiorExterior}. ${l.name}`,
      lines: [
        l.description ? `Description: ${l.description}` : "",
        l.atmosphereNotes ? `Atmosphere: ${l.atmosphereNotes}` : "",
      ].filter(Boolean),
    })),
  });
}

export async function generateCompleteMovieBiblePdf(params: {
  projectTitle: string;
  logline?: string | null;
  characters: BibleCharacterInput[];
  locations: BibleLocationInput[];
}): Promise<Uint8Array> {
  return generateBiblePdfBytes({
    title: `${params.projectTitle} — Complete Movie Bible`,
    subtitle: params.logline || "Comprehensive Story & Production Bible",
    sections: [
      {
        heading: `Cast & Characters (${params.characters.length})`,
        lines: params.characters.map(
          (c) => `• ${c.name} (${c.role})${c.logline ? ` — ${c.logline}` : ""}`,
        ),
      },
      {
        heading: `Locations (${params.locations.length})`,
        lines: params.locations.map(
          (l) =>
            `• ${l.interiorExterior}. ${l.name}${l.description ? ` — ${l.description}` : ""}`,
        ),
      },
    ],
  });
}
