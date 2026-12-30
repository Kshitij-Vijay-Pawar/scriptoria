import { describe, expect, it } from "vitest";
import { analyzeChangeImpact } from "@/lib/story/impact-engine";
import {
  formatContinuityReportMarkdown,
  resolveSecretStateAtScene,
  runContinuityDiagnostics,
} from "@/lib/story/continuity-engine";

describe("Phase 11: Story Intelligence, Trackers & Continuity Suite", () => {
  it("flags affected scenes, dialogue, relationships, and plot threads without auto-modifying text", () => {
    const result = analyzeChangeImpact({
      input: {
        entityType: "character",
        entityName: "Dr. Aris",
        attributeName: "profession",
        oldValue: "Professor",
        newValue: "Journalist",
      },
      scenes: [
        {
          id: "scene-1",
          sceneNumber: "1",
          heading: "INT. UNIVERSITY LECTURE HALL - DAY",
          synopsis: "Dr. Aris gives a lecture.",
          screenplayBlocks: {
            type: "doc",
            content: [
              {
                type: "dialogue",
                content: [{ type: "text", text: "As a Professor, I cannot ignore this evidence." }],
              },
            ],
          },
        },
        {
          id: "scene-2",
          sceneNumber: "2",
          heading: "EXT. HARBOR - NIGHT",
          synopsis: "Dr. Aris meets the informant.",
          screenplayBlocks: { type: "doc", content: [] },
        },
      ],
      relationships: [
        {
          id: "rel-1",
          relationshipType: "mentor",
          description: "Former student of the Professor.",
        },
      ],
      plotThreads: [
        {
          id: "thread-1",
          title: "University Cover-Up",
          description: "The Professor uncovers falsified archives.",
          status: "active",
        },
      ],
    });

    expect(result.autoModified).toBe(false);
    expect(result.impactedScenes.length).toBe(2);
    expect(result.impactedScenes[0]?.reason).toBe("dialogue_reference");
    expect(result.impactedScenes[0]?.suggestedRevision).toContain("Journalist");
    expect(result.impactedRelationships.length).toBe(1);
    expect(result.impactedPlotThreads.length).toBe(1);
    expect(result.totalAffectedItems).toBe(4);
  });

  it("accurately resolves per-scene Secret Tracker knowledge states (unaware -> suspects -> knows)", () => {
    const sceneOrderMap = new Map([
      ["s1", 0],
      ["s2", 1],
      ["s3", 2],
    ]);

    const records = [
      { secretId: "sec-1", characterId: "char-1", state: "unaware" as const, changedInSceneId: "s1" },
      { secretId: "sec-1", characterId: "char-1", state: "suspects" as const, changedInSceneId: "s2" },
      { secretId: "sec-1", characterId: "char-1", state: "knows" as const, changedInSceneId: "s3" },
    ];

    expect(
      resolveSecretStateAtScene({
        knowledgeRecords: records,
        secretId: "sec-1",
        characterId: "char-1",
        sceneOrderMap,
        targetSceneId: "s1",
      }),
    ).toBe("unaware");

    expect(
      resolveSecretStateAtScene({
        knowledgeRecords: records,
        secretId: "sec-1",
        characterId: "char-1",
        sceneOrderMap,
        targetSceneId: "s2",
      }),
    ).toBe("suspects");

    expect(
      resolveSecretStateAtScene({
        knowledgeRecords: records,
        secretId: "sec-1",
        characterId: "char-1",
        sceneOrderMap,
        targetSceneId: "s3",
      }),
    ).toBe("knows");
  });

  it("surfaces unresolved plot threads, orphaned foreshadowing clues, and secret leaks in Continuity Dashboard", () => {
    const report = runContinuityDiagnostics({
      scenes: [
        {
          id: "s1",
          orderIndex: 0,
          sceneNumber: "1",
          heading: "INT. ARCHIVE - DAY",
          objective: "Find the ledger",
          conflict: "Locked vault",
          screenplayBlocks: {
            type: "doc",
            content: [
              { type: "character", content: [{ type: "text", text: "ELENA" }] },
              {
                type: "dialogue",
                content: [{ type: "text", text: "I know about the forged passport!" }],
              },
            ],
          },
        },
      ],
      characters: [
        { id: "c1", name: "Elena", role: "protagonist", motivation: null, goals: null },
      ],
      secrets: [
        {
          id: "sec1",
          title: "forged passport",
          description: "Hidden in the safe",
          status: "active",
        },
      ],
      secretKnowledge: [
        { secretId: "sec1", characterId: "c1", state: "unaware", changedInSceneId: "s1" },
      ],
      plotThreads: [
        {
          id: "pt1",
          title: "Harbor Conspiracy",
          status: "active",
          startSceneId: "s1",
          resolutionSceneId: null,
        },
      ],
      foreshadowing: [
        {
          id: "f1",
          setupSceneId: "s1",
          setupNote: "Silver key dropped near the pier",
          payoffSceneId: null,
          status: "planted",
        },
      ],
    });

    expect(report.readOnly).toBe(true);
    const categories = report.issues.map((i) => i.category);
    expect(categories).toContain("unresolved_subplot");
    expect(categories).toContain("orphaned_foreshadowing");
    expect(categories).toContain("weak_motivation");
    expect(categories).toContain("secret_leak");

    const md = formatContinuityReportMarkdown("The Harbor", report);
    expect(md).toContain("# Story Continuity Report — The Harbor");
    expect(md).toContain("Harbor Conspiracy");
    expect(md).toContain("INT. ARCHIVE - DAY");
  });
});
