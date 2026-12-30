import { describe, expect, it } from "vitest";
import { runAutoProductionBreakdown } from "@/lib/production/breakdown-engine";
import {
  exportScreenplayToDocxXml,
  exportScreenplayToTxt,
  generateCharacterBiblePdf,
  generateCompleteMovieBiblePdf,
  generateLocationBiblePdf,
} from "@/lib/export/extended-export.service";

describe("Phase 13: Pre-Production Studio & Extended Exports", () => {
  it("extracts characters, locations, props, vehicles, SFX, and Day/Night tags in Auto Production Breakdown", () => {
    const report = runAutoProductionBreakdown({
      scenes: [
        {
          id: "s1",
          sceneNumber: "1",
          heading: "EXT. HARBOR PIER - NIGHT",
          screenplayBlocks: {
            type: "doc",
            content: [
              {
                type: "action",
                content: [
                  {
                    type: "text",
                    text: "A black sedan skids through the rain. A crowd gathers as a gunshot echoes. Elena drops the brass compass.",
                  },
                ],
              },
              { type: "character", content: [{ type: "text", text: "ELENA" }] },
              {
                type: "dialogue",
                content: [{ type: "text", text: "We leave now." }],
              },
            ],
          },
        },
        {
          id: "s2",
          sceneNumber: "2",
          heading: "INT. ARCHIVE OFFICE - DAY",
          screenplayBlocks: {
            type: "doc",
            content: [
              { type: "character", content: [{ type: "text", text: "MARCUS" }] },
              {
                type: "dialogue",
                content: [{ type: "text", text: "Check the ledger." }],
              },
            ],
          },
        },
      ],
      knownPropNames: ["brass compass", "ledger"],
      knownCharacterNames: ["Elena", "Marcus"],
    });

    expect(report.totalScenes).toBe(2);
    expect(report.dayScenes).toBe(1);
    expect(report.nightScenes).toBe(1);
    expect(report.highComplexityScenes).toBe(1);

    const s1 = report.sceneBreakdowns[0];
    expect(s1?.interiorExterior).toBe("EXT");
    expect(s1?.timeOfDay).toBe("NIGHT");
    expect(s1?.locationName).toBe("HARBOR PIER");
    expect(s1?.props).toContain("brass compass");
    expect(s1?.vehicles).toContain("sedan");
    expect(s1?.sfx).toContain("rain");
    expect(s1?.sfx).toContain("gunshot");
    expect(s1?.extras).toContain("crowd");
  });

  it("exports valid TXT and DOCX XML screenplay documents", () => {
    const scenes = [
      {
        sceneNumber: "1",
        heading: "INT. LIGHTHOUSE - NIGHT",
        screenplayBlocks: {
          type: "doc",
          content: [
            { type: "action", content: [{ type: "text", text: "The lamp rotates." }] },
            { type: "character", content: [{ type: "text", text: "ELENA" }] },
            { type: "dialogue", content: [{ type: "text", text: "Hold the beam!" }] },
          ],
        },
      },
    ];

    const txt = exportScreenplayToTxt("Harbor Watch", scenes);
    expect(txt).toContain("HARBOR WATCH");
    expect(txt).toContain("INT. LIGHTHOUSE - NIGHT");
    expect(txt).toContain("Hold the beam!");

    const docxXml = exportScreenplayToDocxXml("Harbor Watch", scenes);
    expect(docxXml).toContain("<w:document");
    expect(docxXml).toContain("Courier Prime");
    expect(docxXml).toContain("INT. LIGHTHOUSE - NIGHT");
  });

  it("generates valid Character Bible, Location Bible, and Complete Movie Bible PDFs", async () => {
    const characters = [
      {
        name: "Elena Vance",
        role: "protagonist",
        logline: "Harbor archivist",
        motivation: "Uncover the missing manifest",
        arc: "Cautious observer to whistleblower",
      },
    ];
    const locations = [
      {
        name: "Harbor Pier",
        interiorExterior: "EXT",
        description: "Fog-drenched timber docks",
        atmosphereNotes: "Sodium vapor lamps and salt mist",
      },
    ];

    const charPdf = await generateCharacterBiblePdf("Harbor Watch", characters);
    const locPdf = await generateLocationBiblePdf("Harbor Watch", locations);
    const moviePdf = await generateCompleteMovieBiblePdf({
      projectTitle: "Harbor Watch",
      logline: "An archivist uncovers a maritime conspiracy.",
      characters,
      locations,
    });

    // All three must start with %PDF-
    expect(Buffer.from(charPdf.slice(0, 5)).toString("ascii")).toBe("%PDF-");
    expect(Buffer.from(locPdf.slice(0, 5)).toString("ascii")).toBe("%PDF-");
    expect(Buffer.from(moviePdf.slice(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});
