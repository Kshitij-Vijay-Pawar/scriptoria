import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { generateFountain } from "@/lib/export/fountain-export.service";
import { generateFdx } from "@/lib/export/fdx-export.service";
import { projectBackupSchema } from "@/lib/backup/project-backup.service";
import type { ScriptTree } from "@/lib/screenplay/script.service";

const sampleScript: ScriptTree = {
  id: "33333333-3333-4333-8333-333333333333",
  projectId: "22222222-2222-4222-8222-222222222222",
  title: "The Last Projectionist",
  subtitle: "First Draft",
  writtenBy: "Alex Rivera",
  contactInfo: "alex@studio.com",
  draftNumber: 1,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  acts: [
    {
      id: "44444444-4444-4444-8444-444444444444",
      scriptId: "33333333-3333-4333-8333-333333333333",
      title: "Act I",
      orderIndex: 0,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      sequences: [
        {
          id: "55555555-5555-4555-8555-555555555555",
          actId: "44444444-4444-4444-8444-444444444444",
          title: "Sequence 1",
          orderIndex: 0,
          createdAt: new Date("2026-01-01T00:00:00Z"),
          scenes: [
            {
              id: "66666666-6666-4666-8666-666666666661",
              scriptId: "33333333-3333-4333-8333-333333333333",
              actId: "44444444-4444-4444-8444-444444444444",
              sequenceId: "55555555-5555-4555-8555-555555555555",
              orderIndex: 0,
              sceneNumber: "1",
              heading: "INT. ROXY THEATER - NIGHT",
              customTitle: null,
              timeOfDay: null,
              synopsis: null,
              objective: null,
              conflict: null,
              emotionalTone: null,
              storyPurpose: null,
              importance: "supporting",
              estimatedDurationSec: null,
              status: "draft",
              sceneNotes: null,
              soundMusicNotes: null,
              attachmentsJson: [],
              screenplayBlocks: {
                type: "doc",
                content: [
                  {
                    type: "sceneHeading",
                    content: [{ type: "text", text: "INT. ROXY THEATER - NIGHT" }],
                  },
                  {
                    type: "action",
                    content: [{ type: "text", text: "Silver light & dust motes." }],
                  },
                  {
                    type: "character",
                    content: [{ type: "text", text: "ARJUN" }],
                  },
                  {
                    type: "dialogue",
                    content: [{ type: "text", text: "One last reel." }],
                  },
                  {
                    type: "transition",
                    content: [{ type: "text", text: "CUT TO:" }],
                  },
                ],
              },
              version: 1,
              createdAt: new Date("2026-01-01T00:00:00Z"),
              updatedAt: new Date("2026-01-01T00:00:00Z"),
            },
          ],
        },
      ],
    },
  ],
};

describe("Phase 7 — Fountain, Final Draft (.fdx) & Backup Validation", () => {
  it("exports valid Fountain (.fountain) text with metadata and screenplay blocks", () => {
    const fountain = generateFountain(sampleScript);
    expect(fountain).toContain("Title: The Last Projectionist");
    expect(fountain).toContain("Author: Alex Rivera");
    expect(fountain).toContain("INT. ROXY THEATER - NIGHT");
    expect(fountain).toContain("ARJUN\nOne last reel.");
    expect(fountain).toContain("CUT TO:");
  });

  it("exports valid Final Draft (.fdx) XML with escaped entities", () => {
    const fdx = generateFdx(sampleScript);
    expect(fdx).toContain('<FinalDraft DocumentType="Script"');
    expect(fdx).toContain('<Paragraph Type="Scene Heading" Number="1">');
    expect(fdx).toContain("Silver light &amp; dust motes.");
    expect(fdx).toContain("</FinalDraft>");
  });

  it("validates versioned project backup archives via Zod", () => {
    const valid = projectBackupSchema.safeParse({
      schemaVersion: 1,
      exportedAt: "2026-01-01T00:00:00Z",
      project: {
        title: "The Last Projectionist",
        format: "feature",
      },
      scripts: [],
      characters: [],
      locations: [],
      props: [],
      timelineEvents: [],
      memories: [],
      assetManifest: [],
    });

    expect(valid.success).toBe(true);
  });
});
