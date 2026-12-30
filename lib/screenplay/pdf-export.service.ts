import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { ScriptTree } from "./script.service";

// Industry-standard US Letter screenplay geometry (points: 72pt = 1 inch)
export const SCREENPLAY_PAGE_WIDTH = 612; // 8.5"
export const SCREENPLAY_PAGE_HEIGHT = 792; // 11"
export const MARGIN_LEFT = 108; // 1.5"
export const MARGIN_RIGHT = 72; // 1.0"
export const MARGIN_TOP = 72; // 1.0"
export const MARGIN_BOTTOM = 72; // 1.0"
export const FONT_SIZE = 12; // 12pt Courier
export const LINE_HEIGHT = 12; // 6 lines per inch (industry standard)

interface TiptapNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
}

export interface PdfExportOptions {
  includeTitlePage?: boolean;
  includeSceneNumbers?: boolean;
  includeNotes?: boolean;
  includeHeadings?: boolean;
  includeShots?: boolean;
  includeTransitions?: boolean;
  includeParentheticals?: boolean;
}

/**
 * Sanitizes text for pdf-lib's StandardFonts (WinAnsi encoding) so scripts
 * containing Devanagari, em-dashes, smart quotes, or symbols never crash PDF export.
 */
function sanitizePdfText(text: string): string {
  return text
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

function extractNodeText(node: TiptapNode): string {
  if (node.type === "entityMention") {
    const label = node.attrs?.label;
    return typeof label === "string" ? label : "";
  }
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractNodeText).join("");
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const safe = sanitizePdfText(text);
  const words = safe.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];

  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateScreenplayPdf(
  script: ScriptTree,
  options: PdfExportOptions = {},
): Promise<Uint8Array> {
  const {
    includeTitlePage = true,
    includeSceneNumbers = false,
    includeNotes = false,
    includeHeadings = true,
    includeShots = true,
    includeTransitions = true,
    includeParentheticals = true,
  } = options;

  const pdfDoc = await PDFDocument.create();
  const courier = await pdfDoc.embedFont(StandardFonts.Courier);
  const courierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);
  const courierOblique = await pdfDoc.embedFont(StandardFonts.CourierOblique);
  const ink = rgb(0.1, 0.1, 0.09);

  // 1. Optional Title Page
  if (includeTitlePage) {
    const titlePage = pdfDoc.addPage([
      SCREENPLAY_PAGE_WIDTH,
      SCREENPLAY_PAGE_HEIGHT,
    ]);
    const centerX = SCREENPLAY_PAGE_WIDTH / 2;

    const upperTitle = sanitizePdfText(script.title).toUpperCase() || "UNTITLED SCREENPLAY";
    const titleWidth = courierBold.widthOfTextAtSize(upperTitle, 14);
    titlePage.drawText(upperTitle, {
      x: centerX - titleWidth / 2,
      y: SCREENPLAY_PAGE_HEIGHT * 0.62,
      size: 14,
      font: courierBold,
      color: ink,
    });

    if (script.subtitle) {
      const safeSub = sanitizePdfText(script.subtitle);
      if (safeSub) {
        const subWidth = courier.widthOfTextAtSize(safeSub, FONT_SIZE);
        titlePage.drawText(safeSub, {
          x: centerX - subWidth / 2,
          y: SCREENPLAY_PAGE_HEIGHT * 0.58,
          size: FONT_SIZE,
          font: courier,
          color: ink,
        });
      }
    }

    const byLabel = "Written by";
    const byWidth = courier.widthOfTextAtSize(byLabel, FONT_SIZE);
    titlePage.drawText(byLabel, {
      x: centerX - byWidth / 2,
      y: SCREENPLAY_PAGE_HEIGHT * 0.5,
      size: FONT_SIZE,
      font: courier,
      color: ink,
    });

    const author = sanitizePdfText(script.writtenBy || "Anonymous") || "Anonymous";
    const authorWidth = courier.widthOfTextAtSize(author, FONT_SIZE);
    titlePage.drawText(author, {
      x: centerX - authorWidth / 2,
      y: SCREENPLAY_PAGE_HEIGHT * 0.47,
      size: FONT_SIZE,
      font: courier,
      color: ink,
    });

    if (script.contactInfo) {
      const contactLines = script.contactInfo
        .split("\n")
        .map((l) => sanitizePdfText(l))
        .filter(Boolean);
      contactLines.forEach((line, idx) => {
        titlePage.drawText(line, {
          x: MARGIN_LEFT,
          y: MARGIN_BOTTOM + (contactLines.length - 1 - idx) * LINE_HEIGHT,
          size: FONT_SIZE,
          font: courier,
          color: ink,
        });
      });
    }
  }

  // 2. Script Body Pages
  let pageNumber = 1;
  let page = pdfDoc.addPage([SCREENPLAY_PAGE_WIDTH, SCREENPLAY_PAGE_HEIGHT]);
  let cursorY = SCREENPLAY_PAGE_HEIGHT - MARGIN_TOP;
  let lastCharacterName = "";

  const startNewPage = (continuedCharacter?: string) => {
    pageNumber += 1;
    page = pdfDoc.addPage([SCREENPLAY_PAGE_WIDTH, SCREENPLAY_PAGE_HEIGHT]);
    cursorY = SCREENPLAY_PAGE_HEIGHT - MARGIN_TOP;

    const numText = `${pageNumber}.`;
    const numWidth = courier.widthOfTextAtSize(numText, FONT_SIZE);
    page.drawText(numText, {
      x: SCREENPLAY_PAGE_WIDTH - MARGIN_RIGHT - numWidth,
      y: SCREENPLAY_PAGE_HEIGHT - 36,
      size: FONT_SIZE,
      font: courier,
      color: ink,
    });

    if (continuedCharacter) {
      page.drawText(`${continuedCharacter} (CONT'D)`, {
        x: 266, // 3.7" from left
        y: cursorY,
        size: FONT_SIZE,
        font: courier,
        color: ink,
      });
      cursorY -= LINE_HEIGHT;
    }
  };

  const ensureSpace = (linesNeeded: number, isDialogue = false) => {
    const minY = MARGIN_BOTTOM + (isDialogue ? LINE_HEIGHT : 0);
    if (cursorY - linesNeeded * LINE_HEIGHT < minY) {
      if (isDialogue && lastCharacterName) {
        page.drawText("(MORE)", {
          x: 266,
          y: MARGIN_BOTTOM,
          size: FONT_SIZE,
          font: courier,
          color: ink,
        });
        startNewPage(lastCharacterName);
      } else {
        startNewPage();
      }
    }
  };

  const allScenes = script.acts.flatMap((act) =>
    act.sequences.flatMap((seq) => seq.scenes),
  );

  for (const scene of allScenes) {
    const doc = scene.screenplayBlocks as unknown as TiptapNode;
    const blocks = Array.isArray(doc?.content) ? doc.content : [];

    for (const block of blocks) {
      const type = block.type ?? "action";
      if (type === "note" && !includeNotes) continue;
      if (
        (type === "heading1" || type === "heading2" || type === "heading3") &&
        !includeHeadings
      ) {
        continue;
      }
      if (type === "shot" && !includeShots) continue;
      if (type === "transition" && !includeTransitions) continue;
      if (type === "parenthetical" && !includeParentheticals) continue;

      const rawText = sanitizePdfText(extractNodeText(block));
      if (!rawText) continue;

      if (type === "note") {
        lastCharacterName = "";
        const maxWidth = SCREENPLAY_PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT - 16;
        const lines = wrapText(`// ${rawText}`, courierOblique, 10, maxWidth);
        ensureSpace(lines.length + 1);
        for (const line of lines) {
          page.drawText(line, {
            x: MARGIN_LEFT + 8,
            y: cursorY,
            size: 10,
            font: courierOblique,
            color: rgb(0.4, 0.4, 0.38),
          });
          cursorY -= LINE_HEIGHT;
        }
        cursorY -= LINE_HEIGHT * 0.4;
      } else if (
        type === "heading1" ||
        type === "heading2" ||
        type === "heading3"
      ) {
        lastCharacterName = "";
        const size = type === "heading1" ? 14 : type === "heading2" ? 13 : 12;
        const text = type === "heading3" ? rawText.toUpperCase() : rawText;
        const maxWidth = SCREENPLAY_PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
        const lines = wrapText(text, courierBold, size, maxWidth);
        cursorY -= LINE_HEIGHT * 0.75;
        ensureSpace(lines.length + 1);
        for (const line of lines) {
          page.drawText(line, {
            x: MARGIN_LEFT,
            y: cursorY,
            size,
            font: courierBold,
            color: ink,
          });
          cursorY -= LINE_HEIGHT + (size > 12 ? 2 : 0);
        }
        cursorY -= LINE_HEIGHT * 0.5;
      } else if (type === "shot") {
        lastCharacterName = "";
        const text = rawText.toUpperCase();
        const maxWidth = SCREENPLAY_PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
        const lines = wrapText(text, courierBold, FONT_SIZE, maxWidth);
        cursorY -= LINE_HEIGHT * 0.5;
        ensureSpace(lines.length + 1);
        for (const line of lines) {
          page.drawText(line, {
            x: MARGIN_LEFT,
            y: cursorY,
            size: FONT_SIZE,
            font: courierBold,
            color: ink,
          });
          cursorY -= LINE_HEIGHT;
        }
        cursorY -= LINE_HEIGHT * 0.5;
      } else if (type === "sceneHeading") {
        lastCharacterName = "";
        cursorY -= LINE_HEIGHT;
        const text = rawText.toUpperCase();
        const maxWidth = SCREENPLAY_PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
        const lines = wrapText(text, courierBold, FONT_SIZE, maxWidth);
        ensureSpace(lines.length + 1);

        if (includeSceneNumbers && scene.sceneNumber) {
          page.drawText(sanitizePdfText(scene.sceneNumber), {
            x: 54,
            y: cursorY,
            size: FONT_SIZE,
            font: courierBold,
            color: ink,
          });
        }

        for (const line of lines) {
          page.drawText(line, {
            x: MARGIN_LEFT,
            y: cursorY,
            size: FONT_SIZE,
            font: courierBold,
            color: ink,
          });
          cursorY -= LINE_HEIGHT;
        }
        cursorY -= LINE_HEIGHT * 0.5;
      } else if (type === "character") {
        const text = rawText.toUpperCase();
        lastCharacterName = text.replace(/\s*\(.*\)$/, "");
        cursorY -= LINE_HEIGHT * 0.75;
        ensureSpace(2);
        page.drawText(text, {
          x: 266, // 3.7" from left
          y: cursorY,
          size: FONT_SIZE,
          font: courier,
          color: ink,
        });
        cursorY -= LINE_HEIGHT;
      } else if (type === "parenthetical") {
        const text = rawText.startsWith("(") ? rawText : `(${rawText})`;
        const lines = wrapText(text, courierOblique, FONT_SIZE, 160);
        ensureSpace(lines.length, true);
        for (const line of lines) {
          page.drawText(line, {
            x: 223, // 3.1" from left
            y: cursorY,
            size: FONT_SIZE,
            font: courierOblique,
            color: ink,
          });
          cursorY -= LINE_HEIGHT;
        }
      } else if (type === "dialogue") {
        const dialogueLeft = 180; // 2.5" from left
        const dialogueMaxWidth = SCREENPLAY_PAGE_WIDTH - dialogueLeft - 180;
        const lines = wrapText(rawText, courier, FONT_SIZE, dialogueMaxWidth);
        for (const line of lines) {
          ensureSpace(1, true);
          page.drawText(line, {
            x: dialogueLeft,
            y: cursorY,
            size: FONT_SIZE,
            font: courier,
            color: ink,
          });
          cursorY -= LINE_HEIGHT;
        }
      } else if (type === "transition") {
        lastCharacterName = "";
        const text = rawText.toUpperCase();
        cursorY -= LINE_HEIGHT * 0.5;
        ensureSpace(1);
        const width = courier.widthOfTextAtSize(text, FONT_SIZE);
        page.drawText(text, {
          x: SCREENPLAY_PAGE_WIDTH - MARGIN_RIGHT - width,
          y: cursorY,
          size: FONT_SIZE,
          font: courier,
          color: ink,
        });
        cursorY -= LINE_HEIGHT * 1.5;
      } else {
        // Action
        lastCharacterName = "";
        const maxWidth = SCREENPLAY_PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
        const lines = wrapText(rawText, courier, FONT_SIZE, maxWidth);
        ensureSpace(lines.length);
        for (const line of lines) {
          page.drawText(line, {
            x: MARGIN_LEFT,
            y: cursorY,
            size: FONT_SIZE,
            font: courier,
            color: ink,
          });
          cursorY -= LINE_HEIGHT;
        }
        cursorY -= LINE_HEIGHT * 0.75;
      }
    }
  }

  return pdfDoc.save();
}
