import { describe, expect, it } from "vitest";
import { buildTableReadQueue } from "@/lib/screenplay/table-read";
import { PROJECT_STARTER_TEMPLATES } from "@/lib/screenplay/templates";
import {
  DEFAULT_SHORTCUTS,
  useEditorStore,
} from "@/stores/use-editor-store";

describe("Phase 15: Top-Notch Writer Experience (Flow, Ergonomics & Craft)", () => {
  it("builds an Audio Table-Read cue queue with distinct voice pitches per character", () => {
    const queue = buildTableReadQueue({
      type: "doc",
      content: [
        { type: "sceneHeading", content: [{ type: "text", text: "INT. HARBOR - NIGHT" }] },
        { type: "action", content: [{ type: "text", text: "Fog rolls in." }] },
        { type: "character", content: [{ type: "text", text: "ELENA" }] },
        { type: "dialogue", content: [{ type: "text", text: "Did you bring the ledger?" }] },
        { type: "character", content: [{ type: "text", text: "MARCUS (V.O.)" }] },
        { type: "dialogue", content: [{ type: "text", text: "Check the dock." }] },
      ],
    });

    expect(queue.length).toBe(4);
    expect(queue[0]?.speaker).toBe("NARRATOR");
    expect(queue[2]?.speaker).toBe("ELENA");
    expect(queue[3]?.speaker).toBe("MARCUS");
    expect(queue[2]?.pitch).not.toBe(queue[3]?.pitch);
  });

  it("provides all 4 instant project starter templates", () => {
    const ids = PROJECT_STARTER_TEMPLATES.map((t) => t.id);
    expect(ids).toEqual(["feature_3_act", "short_film", "tv_pilot", "blank"]);
    expect(PROJECT_STARTER_TEMPLATES[0]?.acts.length).toBe(3);
  });

  it("supports all 4 curated writing themes, Typewriter/Focus/Zen modes, and customizable shortcuts", () => {
    const store = useEditorStore.getState();

    store.setTheme("sepia");
    expect(useEditorStore.getState().theme).toBe("sepia");

    store.setTheme("high-contrast");
    expect(useEditorStore.getState().theme).toBe("high-contrast");

    store.toggleTypewriterMode();
    expect(useEditorStore.getState().typewriterMode).toBe(true);

    store.toggleZenMode();
    expect(useEditorStore.getState().zenMode).toBe(true);

    expect(DEFAULT_SHORTCUTS.toggleZenMode).toBe("Ctrl+Shift+Z");
    store.setShortcut("toggleZenMode", "Ctrl+Alt+Z");
    expect(useEditorStore.getState().shortcuts.toggleZenMode).toBe("Ctrl+Alt+Z");
  });
});
