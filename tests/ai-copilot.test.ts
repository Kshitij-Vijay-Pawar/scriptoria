import { describe, expect, it, vi } from "vitest";
import type { Scene } from "@/lib/db/schema";

vi.mock("@/lib/db", () => ({ db: {} }));

import { selectAdjacentScenes } from "@/lib/ai/context/story-context.service";
import { buildCopilotPrompts } from "@/lib/ai/prompts/prompt-builder.service";
import {
  formatCopilotMemoryAppliedMarker,
  formatCopilotStepMarker,
  parseCopilotMessage,
} from "@/lib/ai/copilot-actions";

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

  it("includes memory IDs and categories in prompts when approvedMemoryRecords are provided", () => {
    const { systemPrompt, userPrompt } = buildCopilotPrompts({
      actionType: "chat",
      userPrompt: "Change the ending goal so Arjun saves the theater.",
      context: {
        activeScene: {
          id: "s3",
          heading: "INT. ROXY THEATER - NIGHT",
          text: "ARJUN threads the 35mm film.",
        },
        previousScene: null,
        nextScene: null,
        linkedCharacters: [],
        linkedLocations: [],
        approvedMemories: ["The theater closes permanently."],
        approvedMemoryRecords: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            memoryType: "canonical",
            content: "The theater closes permanently.",
          },
        ],
      },
    });

    expect(systemPrompt).toContain("scriptoria-plan");
    expect(systemPrompt).toContain("scriptoria-memory");
    expect(systemPrompt).toContain("scriptoria-actions");
    expect(userPrompt).toContain(
      "[id=11111111-1111-4111-8111-111111111111] (canonical): The theater closes permanently.",
    );
  });

  it("parses server steps, task plan, memory updates, memory summary, and multi-file actions cleanly", () => {
    const raw = [
      formatCopilotStepMarker({
        id: "read_memory",
        label: "Read project memory",
        status: "done",
        detail: "2 facts loaded",
      }),
      formatCopilotStepMarker({
        id: "read_script",
        label: "Read screenplay structure",
        status: "done",
        detail: "2 acts, 4 scenes",
      }),
      "```scriptoria-plan",
      JSON.stringify([
        { id: "t1", title: "Update project goal in memory", type: "memory" },
        { id: "t2", title: "Rewrite Act I Scene 1", type: "scene" },
      ]),
      "```",
      "```scriptoria-memory",
      JSON.stringify([
        {
          op: "update",
          memoryId: "11111111-1111-4111-8111-111111111111",
          memoryType: "canonical",
          content: "Arjun saves the Roxy Theater from closing.",
          reason: "Writer updated the project goal",
        },
      ]),
      "```",
      "I updated the project goal in memory and drafted the scene rewrite below.",
      "```scriptoria-actions",
      JSON.stringify([
        {
          type: "update_scene",
          sceneId: "22222222-2222-4222-8222-222222222222",
          sceneHeading: "INT. ROXY THEATER - NIGHT",
          summary: "Update opening to reflect saving the theater",
          mode: "patch",
          findText: "ARJUN locks the doors forever.",
          replaceText: "ARJUN wedges the doors open and calls the neighborhood.",
        },
      ]),
      "```",
      formatCopilotMemoryAppliedMarker({
        added: 0,
        updated: 1,
        deleted: 0,
        items: [
          {
            op: "update",
            memoryId: "11111111-1111-4111-8111-111111111111",
            memoryType: "canonical",
            content: "Arjun saves the Roxy Theater from closing.",
          },
        ],
      }),
    ].join("\n");

    const parsed = parseCopilotMessage(raw);
    expect(parsed.steps).toHaveLength(2);
    expect(parsed.steps[0]?.detail).toBe("2 facts loaded");
    expect(parsed.plan).toHaveLength(2);
    expect(parsed.memoryOps).toHaveLength(1);
    expect(parsed.memoryApplied?.updated).toBe(1);
    expect(parsed.actions).toHaveLength(1);
    expect(parsed.prose).toBe(
      "I updated the project goal in memory and drafted the scene rewrite below.",
    );
  });

  it("includes project characters, locations, and timeline in prompts and parses their actions", () => {
    const { userPrompt } = buildCopilotPrompts({
      actionType: "chat",
      userPrompt: "Update Arjun's arc and add a new rooftop location and timeline beat.",
      context: {
        activeScene: {
          id: "s3",
          heading: "INT. ROXY THEATER - NIGHT",
          text: "ARJUN threads the 35mm film.",
        },
        previousScene: null,
        nextScene: null,
        linkedCharacters: [],
        linkedLocations: [],
        projectCharacters: [
          {
            id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            name: "ARJUN",
            role: "protagonist",
            age: "32",
            logline: null,
            bio: "Projectionist",
            arc: "Learns to fight for what matters",
            voiceNotes: null,
            motivation: null,
            goals: "Save the theater",
            fears: null,
            secrets: null,
          },
        ],
        projectLocations: [
          {
            id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
            name: "ROXY THEATER",
            interiorExterior: "INT",
            timeOfDayDefault: "NIGHT",
            description: "Art-deco cinema",
            atmosphereNotes: "Dusty warm light",
          },
        ],
        projectTimelineEvents: [
          {
            id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
            title: "Eviction Notice Arrives",
            description: "Landlord delivers final warning",
            storyDate: "Day 1",
            orderIndex: 0,
            linkedSceneId: null,
          },
        ],
        approvedMemories: [],
      },
    });

    expect(userPrompt).toContain("## Project Characters (Story Bible)");
    expect(userPrompt).toContain("[id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa] ARJUN");
    expect(userPrompt).toContain("## Project Locations (Story Bible)");
    expect(userPrompt).toContain("[id=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb] INT. ROXY THEATER");
    expect(userPrompt).toContain("## Project Timeline Events");
    expect(userPrompt).toContain("[id=cccccccc-cccc-4ccc-8ccc-cccccccccccc] #1 [Day 1] Eviction Notice Arrives");

    const parsed = parseCopilotMessage(
      [
        "Proposed updates to keep your Story Bible in sync:",
        "```scriptoria-actions",
        JSON.stringify([
          {
            type: "update_character",
            characterId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            name: "ARJUN",
            arc: "Transforms from passive observer to community leader",
            summary: "Update Arjun's character arc",
          },
          {
            type: "create_location",
            name: "ROXY ROOFTOP",
            interiorExterior: "EXT",
            timeOfDayDefault: "NIGHT",
            description: "Overlooking the city neon signs",
            summary: "Add rooftop location",
          },
          {
            type: "create_timeline_event",
            title: "Rooftop Rally",
            storyDate: "Day 2 · Night",
            description: "Neighbors gather to save the cinema",
            summary: "Add climax beat to timeline",
          },
        ]),
        "```",
      ].join("\n"),
    );

    expect(parsed.actions).toHaveLength(3);
    expect(parsed.actions.map((a) => a.type)).toEqual([
      "update_character",
      "create_location",
      "create_timeline_event",
    ]);
  });
});
