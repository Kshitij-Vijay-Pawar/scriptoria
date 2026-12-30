import { describe, expect, it, vi } from "vitest";
import type { Scene } from "@/lib/db/schema";

vi.mock("@/lib/db", () => ({ db: {} }));

import { selectAdjacentScenes } from "@/lib/ai/context/story-context.service";
import { buildCopilotPrompts } from "@/lib/ai/prompts/prompt-builder.service";

function makeScene(id: string, orderIndex: number, heading: string): Scene {
  return {
    id,
    scriptId: "script-1",
    actId: "act-1",
    sequenceId: "seq-1",
    orderIndex,
    sceneNumber: String(orderIndex + 1),
    heading,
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
    screenplayBlocks: { type: "doc", content: [] },
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe("Phase 5 — AI Copilot Context Selection (Workflow Test #6 Part 1)", () => {
  it("selects only the active scene and its immediate previous and next neighbors", () => {
    const ordered = [
      makeScene("s1", 0, "INT. SCENE 1 - DAY"),
      makeScene("s2", 1, "INT. SCENE 2 - DAY"),
      makeScene("s3", 2, "INT. SCENE 3 - NIGHT"),
      makeScene("s4", 3, "EXT. SCENE 4 - DAWN"),
      makeScene("s5", 4, "INT. SCENE 5 - DAY"),
    ];

    const selected = selectAdjacentScenes(ordered, "s3");
    expect(selected.previous?.id).toBe("s2");
    expect(selected.active?.id).toBe("s3");
    expect(selected.next?.id).toBe("s4");
  });

  it("builds focused Copilot prompts with linked characters, locations, and approved memories", () => {
    const { systemPrompt, userPrompt } = buildCopilotPrompts({
      actionType: "continue_scene",
      userPrompt: "Have Arjun reveal the hidden reel.",
      context: {
        activeScene: {
          id: "s3",
          heading: "INT. ROXY THEATER - NIGHT",
          text: "ARJUN threads the 35mm film.",
        },
        previousScene: {
          id: "s2",
          heading: "EXT. MARQUEE - NIGHT",
          text: "Rain falls on the darkened sign.",
        },
        nextScene: null,
        linkedCharacters: [
          {
            id: "c1",
            name: "ARJUN",
            role: "protagonist",
            arc: "Lets go of the past",
            voiceNotes: "Measured, poetic",
            bio: null,
          },
        ],
        linkedLocations: [
          {
            id: "l1",
            name: "ROXY THEATER",
            interiorExterior: "INT",
            atmosphereNotes: "Warm tungsten dust",
          },
        ],
        approvedMemories: ["The Roxy Theater closes permanently at midnight."],
      },
    });

    expect(systemPrompt).toContain("Continue the active screenplay scene");
    expect(userPrompt).toContain("ARJUN (protagonist)");
    expect(userPrompt).toContain("INT. ROXY THEATER");
    expect(userPrompt).toContain("The Roxy Theater closes permanently at midnight.");
    expect(userPrompt).toContain("Previous Scene (EXT. MARQUEE - NIGHT)");
  });
});
