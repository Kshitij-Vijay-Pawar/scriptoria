import { describe, expect, it } from "vitest";
import {
  applyResolvedHunks,
  computeTextDiffHunks,
  resolveAllHunks,
} from "@/lib/ai/diff/diff-engine";
import { pushCommitSchema, testAiKeySchema } from "@/lib/validators/versioning";

describe("Phase 14: BYOK AI Settings, Diff Review UX & Git-Like Single-Branch Versioning", () => {
  it("computes Previous vs. New diff hunks and resolves per-hunk Accept/Reject and bulk Accept All/Reject All non-destructively", () => {
    const previous = "INT. HARBOR - NIGHT\nRain falls softly.\nELENA waits.";
    const proposed = "INT. HARBOR - NIGHT\nRain lashes the pier.\nELENA waits.\nA horn blasts.";

    const hunks = computeTextDiffHunks(previous, proposed);
    expect(hunks.length).toBe(4);
    expect(hunks[0]?.kind).toBe("unchanged");
    expect(hunks[1]?.kind).toBe("modified");
    expect(hunks[1]?.status).toBe("pending");
    expect(hunks[3]?.kind).toBe("added");
    expect(hunks[3]?.status).toBe("pending");

    // Pending hunks never overwrite original text
    expect(applyResolvedHunks(hunks)).toBe(previous);

    // Accept All applies every proposed change
    const allAccepted = resolveAllHunks(hunks, "accepted");
    expect(applyResolvedHunks(allAccepted)).toBe(proposed);

    // Reject All preserves original text
    const allRejected = resolveAllHunks(hunks, "rejected");
    expect(applyResolvedHunks(allRejected)).toBe(previous);

    // Per-hunk selective accept (accept line 2, reject line 4)
    const selective = hunks.map((h) =>
      h.id === "hunk-1"
        ? { ...h, status: "accepted" as const }
        : h.id === "hunk-3"
          ? { ...h, status: "rejected" as const }
          : h,
    );
    expect(applyResolvedHunks(selective)).toBe(
      "INT. HARBOR - NIGHT\nRain lashes the pier.\nELENA waits.",
    );
  });

  it("enforces required commit message and optional description for single-branch script pushes", () => {
    const emptyMsg = pushCommitSchema.safeParse({ message: "   ", description: "notes" });
    expect(emptyMsg.success).toBe(false);

    const valid = pushCommitSchema.safeParse({
      message: "Polish Act 2 climax",
      description: "Tightened confrontation dialogue",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.message).toBe("Polish Act 2 climax");
      expect(valid.data.description).toBe("Tightened confrontation dialogue");
    }
  });

  it("validates BYOK provider key test payloads for Gemini, OpenAI, and Anthropic", () => {
    expect(
      testAiKeySchema.safeParse({
        provider: "gemini",
        apiKey: "AIzaSyExampleKey123456",
      }).success,
    ).toBe(true);

    expect(
      testAiKeySchema.safeParse({
        provider: "openai",
        apiKey: "sk-proj-example123456",
      }).success,
    ).toBe(true);

    expect(
      testAiKeySchema.safeParse({
        provider: "anthropic",
        apiKey: "sk-ant-api03-example123",
      }).success,
    ).toBe(true);
  });
});
