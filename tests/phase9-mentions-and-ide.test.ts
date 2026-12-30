import { beforeEach, describe, expect, it } from "vitest";
import {
  detectMentionTrigger,
  extractStructuredMentions,
  findNearDuplicates,
  parseSceneHeading,
} from "@/features/editor/mentions/scene-heading-parser";
import { ELEMENT_LABELS } from "@/lib/screenplay/types";
import { useWorkspaceStore } from "@/stores/use-workspace-store";
import { useEditorStore } from "@/stores/use-editor-store";

describe("Phase 9: Scene Heading Intelligence", () => {
  it("parses INT., EXT., and INT./EXT. headings with location and time of day", () => {
    expect(parseSceneHeading("INT. POLICE STATION – NIGHT")).toEqual({
      sceneType: "INT",
      location: "POLICE STATION",
      timeOfDay: "NIGHT",
      isComplete: true,
    });

    expect(parseSceneHeading("INT./EXT. PATROL CAR - CONTINUOUS")).toEqual({
      sceneType: "INT/EXT",
      location: "PATROL CAR",
      timeOfDay: "CONTINUOUS",
      isComplete: true,
    });

    expect(parseSceneHeading("EXT. VILLAGE SQUARE - MORNING")).toEqual({
      sceneType: "EXT",
      location: "VILLAGE SQUARE",
      timeOfDay: "MORNING",
      isComplete: true,
    });
  });

  it("handles partial headings while typing", () => {
    const partial = parseSceneHeading("INT. ROXY THEATER");
    expect(partial.sceneType).toBe("INT");
    expect(partial.location).toBe("ROXY THEATER");
    expect(partial.timeOfDay).toBeNull();
    expect(partial.isComplete).toBe(false);
  });
});

describe("Phase 9: Entity Mention Trigger Detection & Duplicate Guard", () => {
  it("detects @, #, !, ^, [[, and / triggers", () => {
    expect(detectMentionTrigger("Talk to @Rudra")).toMatchObject({
      trigger: "@",
      entityType: "character",
      query: "Rudra",
    });
    expect(detectMentionTrigger("Arrive at #VillageSquare")).toMatchObject({
      trigger: "#",
      entityType: "location",
      query: "VillageSquare",
    });
    expect(detectMentionTrigger("Grabs !EvidenceFile")).toMatchObject({
      trigger: "!",
      entityType: "prop",
      query: "EvidenceFile",
    });
    expect(detectMentionTrigger("Before ^MurderReveal")).toMatchObject({
      trigger: "^",
      entityType: "event",
      query: "MurderReveal",
    });
    expect(detectMentionTrigger("See [[Scene 12")).toMatchObject({
      trigger: "[[",
      entityType: "scene",
      query: "Scene 12",
    });
    expect(detectMentionTrigger("/shot")).toMatchObject({
      trigger: "/",
      entityType: "command",
      query: "shot",
    });
  });

  it("does not trigger on mid-word symbols like email addresses", () => {
    expect(detectMentionTrigger("email me at writer@studio.com")).toBeNull();
  });

  it("detects near-duplicate entity names and aliases", () => {
    const dupes = findNearDuplicates("Rudra Pawar", [
      "Rudra",
      "Maya",
      "Inspector Rao",
    ]);
    expect(dupes).toEqual(["Rudra"]);
  });

  it("extracts ID-linked structured mentions from Tiptap JSON", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "action",
          content: [
            {
              type: "entityMention",
              attrs: {
                entityType: "character",
                entityId: "11111111-1111-1111-1111-111111111111",
                label: "Rudra",
                trigger: "@",
              },
            },
            { type: "text", text: " enters " },
            {
              type: "entityMention",
              attrs: {
                entityType: "location",
                entityId: "22222222-2222-2222-2222-222222222222",
                label: "Police Station",
                trigger: "#",
              },
            },
          ],
        },
      ],
    };

    const refs = extractStructuredMentions(doc);
    expect(refs).toHaveLength(2);
    expect(refs[0]).toMatchObject({
      entityType: "character",
      entityId: "11111111-1111-1111-1111-111111111111",
    });
    expect(refs[1]).toMatchObject({
      entityType: "location",
      entityId: "22222222-2222-2222-2222-222222222222",
    });
  });
});

describe("Phase 9: Screenplay Elements & Workspace Store", () => {
  beforeEach(() => {
    useWorkspaceStore.getState().resetWorkspace();
  });

  it("registers Shot and Note screenplay elements and avatar display setting", () => {
    expect(ELEMENT_LABELS.shot.label).toBe("Shot");
    expect(ELEMENT_LABELS.note.label).toBe("Writer Note");

    useEditorStore.getState().setAvatarDisplayMode("hover-only");
    expect(useEditorStore.getState().avatarDisplayMode).toBe("hover-only");
    useEditorStore.getState().setAvatarDisplayMode("inline");
  });

  it("manages multi-tab workspace, favorites, recents, and zen mode", () => {
    const store = useWorkspaceStore.getState();
    store.openTab({ id: "s1", kind: "scene", title: "INT. OFFICE - DAY", sceneId: "s1" });
    store.openTab({ id: "s2", kind: "scene", title: "EXT. STREET - NIGHT", sceneId: "s2" });

    expect(useWorkspaceStore.getState().openTabs).toHaveLength(2);
    expect(useWorkspaceStore.getState().activeTabId).toBe("s2");

    store.toggleFavorite("s1");
    expect(useWorkspaceStore.getState().favorites).toContain("s1");

    store.recordRecent({ id: "s1", kind: "scene", title: "INT. OFFICE - DAY", sceneId: "s1" });
    expect(useWorkspaceStore.getState().recentItems[0]?.id).toBe("s1");

    store.toggleZenMode();
    expect(useWorkspaceStore.getState().zenMode).toBe(true);

    store.closeTab("s2");
    expect(useWorkspaceStore.getState().openTabs).toHaveLength(1);
    expect(useWorkspaceStore.getState().activeTabId).toBe("s1");
  });
});
