import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { extractSceneEntityMentions } from "@/lib/story-bible/scene-linking.service";

describe("Phase 3 — Story Bible Scene Entity Auto-Linking", () => {
  it("extracts normalized character names (stripping O.S./V.O./CONT'D) and scene headings", () => {
    const blocks = {
      type: "doc",
      content: [
        {
          type: "sceneHeading",
          content: [{ type: "text", text: "INT. ROXY THEATER - NIGHT" }],
        },
        {
          type: "character",
          content: [{ type: "text", text: "ARJUN (V.O.)" }],
        },
        {
          type: "dialogue",
          content: [{ type: "text", text: "One last reel." }],
        },
        {
          type: "character",
          content: [{ type: "text", text: "MAYA (O.S.)" }],
        },
        {
          type: "character",
          content: [{ type: "text", text: "ARJUN (CONT'D)" }],
        },
      ],
    };

    const result = extractSceneEntityMentions(
      "INT. ROXY THEATER - NIGHT",
      blocks,
    );

    expect(result.characterNames).toEqual(["ARJUN", "MAYA"]);
    expect(result.headingTexts).toContain("INT. ROXY THEATER - NIGHT");
  });
});
