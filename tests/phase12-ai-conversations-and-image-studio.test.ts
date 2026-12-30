import { describe, expect, it, vi } from "vitest";
import { evaluateMemoryMutationPolicy } from "@/lib/ai/memory/memory-policy";
import { buildConsistentImagePrompt } from "@/lib/visuals/image-consistency";
import { copilotActionTypeSchema } from "@/lib/validators/ai";

vi.mock("server-only", () => ({}));
import { buildCopilotPrompts } from "@/lib/ai/prompts/prompt-builder.service";

describe("Phase 12: AI Conversations, Memory Policy & Visual AI Image Studio", () => {
  it("supports all 12 inline Copilot writing actions", () => {
    const twelveActions = [
      "continue",
      "rewrite",
      "expand",
      "shorten",
      "improve",
      "translate",
      "alternative",
      "dialogue",
      "emotion",
      "tension",
      "realism",
      "cinematic",
    ] as const;

    for (const action of twelveActions) {
      expect(copilotActionTypeSchema.parse(action)).toBe(action);
      const built = buildCopilotPrompts({
        actionType: action,
        userPrompt: "Apply to beat 2",
        context: {
          activeScene: {
            id: "s1",
            heading: "INT. HARBOR OFFICE - NIGHT",
            text: "Rain lashes the glass.",
          },
          previousScene: null,
          nextScene: null,
          linkedCharacters: [],
          linkedLocations: [],
          approvedMemories: [],
        },
      });
      expect(built.systemPrompt.length).toBeGreaterThan(40);
      expect(built.userPrompt).toContain("INT. HARBOR OFFICE - NIGHT");
    }
  });

  it("auto-adds brand-new memory facts but requires explicit permission with description for updates and removals", () => {
    const existing = [
      {
        id: "mem-1",
        content: "Elena carries a brass compass from her father.",
        memoryType: "canonical",
        status: "approved",
      },
    ];

    const addDecision = evaluateMemoryMutationPolicy(
      {
        kind: "add",
        proposedContent: "The lighthouse generator fails at midnight.",
        reason: "Introduced in Scene 4",
      },
      existing,
    );
    expect(addDecision.decision).toBe("auto_add");
    expect(addDecision.requiresWriterApproval).toBe(false);

    const updateDecision = evaluateMemoryMutationPolicy(
      {
        kind: "update",
        targetMemoryId: "mem-1",
        proposedContent: "Elena carries a silver pocket watch from her father.",
        reason: "Scene 7 dialogue changed the heirloom",
      },
      existing,
    );
    expect(updateDecision.decision).toBe("require_permission");
    expect(updateDecision.requiresWriterApproval).toBe(true);
    expect(updateDecision.affectedMemoryId).toBe("mem-1");
    expect(updateDecision.description).toContain("UPDATING");
    expect(updateDecision.description).toContain("brass compass");

    const removeDecision = evaluateMemoryMutationPolicy(
      {
        kind: "remove",
        targetMemoryId: "mem-1",
        proposedContent: "",
        reason: "Writer cut the compass subplot",
      },
      existing,
    );
    expect(removeDecision.decision).toBe("require_permission");
    expect(removeDecision.requiresWriterApproval).toBe(true);
    expect(removeDecision.description).toContain("REMOVING");
  });

  it("automatically injects approved canonical references and entity description in Image Studio", () => {
    const plan = buildConsistentImagePrompt({
      basePrompt: "Standing on the rain-slicked pier holding a lantern",
      generationType: "character_portrait",
      style: "35mm film still",
      lighting: "chiaroscuro",
      cameraAngle: "medium close-up",
      aspectRatio: "16:9",
      entityName: "Elena Vance",
      entityDescription: "Mid-30s, dark wool coat, sharp eyes, silver hairpin",
      approvedReferenceAssetIds: ["ref-approved-1", "ref-approved-2"],
      explicitReferenceAssetIds: ["ref-extra-3"],
    });

    expect(plan.injectedApprovedCount).toBe(2);
    expect(plan.mergedReferenceAssetIds).toEqual([
      "ref-approved-1",
      "ref-approved-2",
      "ref-extra-3",
    ]);
    expect(plan.finalPrompt).toContain("Subject: Elena Vance");
    expect(plan.finalPrompt).toContain("Canonical Appearance: Mid-30s");
    expect(plan.finalPrompt).toContain("2 approved canonical reference image(s)");
  });
});
