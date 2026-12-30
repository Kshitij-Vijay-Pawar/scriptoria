import { describe, expect, it } from "vitest";
import {
  BOARD_TYPE_CATALOG,
  CONSPIRACY_VISIBILITY_LABELS,
  filterEdgesByAct,
  resolveEngineForBoardType,
  type GraphEdgeData,
} from "@/features/boards/board-engine-helpers";
import { RELATIONSHIP_TYPES } from "@/lib/db/schema/boards";
import {
  createBoardSchema,
  createConspiracyLinkSchema,
  createRelationshipEvolutionSchema,
} from "@/lib/validators/boards";

describe("Phase 10: Dual-Engine Visual Boards Architecture", () => {
  it("maps all 12 board types to the correct engine (tldraw, reactflow, timeline)", () => {
    expect(BOARD_TYPE_CATALOG).toHaveLength(12);
    expect(resolveEngineForBoardType("main")).toBe("tldraw");
    expect(resolveEngineForBoardType("conspiracy")).toBe("tldraw");
    expect(resolveEngineForBoardType("mood")).toBe("tldraw");
    expect(resolveEngineForBoardType("relationship")).toBe("reactflow");
    expect(resolveEngineForBoardType("flowchart")).toBe("reactflow");
    expect(resolveEngineForBoardType("story_arc")).toBe("reactflow");
    expect(resolveEngineForBoardType("timeline")).toBe("timeline");
    expect(resolveEngineForBoardType("scene")).toBe("timeline");
  });

  it("supports all 13 character relationship types and 4 conspiracy visibility modes", () => {
    expect(RELATIONSHIP_TYPES).toHaveLength(13);
    expect(RELATIONSHIP_TYPES).toContain("Political Alliance");
    expect(RELATIONSHIP_TYPES).toContain("Betrayal");
    expect(Object.keys(CONSPIRACY_VISIBILITY_LABELS)).toEqual([
      "audience",
      "protagonist",
      "writer_only",
      "revealed_later",
    ]);
  });

  it("filters relationship graph edges by Act scrubber selection", () => {
    const edges: GraphEdgeData[] = [
      { id: "e1", source: "a", target: "b", relationshipType: "Friendship", actRef: "Act 1" },
      { id: "e2", source: "a", target: "b", relationshipType: "Rivalry", actRef: "Act 2" },
      { id: "e3", source: "a", target: "b", relationshipType: "Enemy", actRef: "Act 3" },
      { id: "e4", source: "a", target: "c", relationshipType: "Family" },
    ];

    expect(filterEdgesByAct(edges, "ALL")).toHaveLength(4);
    expect(filterEdgesByAct(edges, "Act 1").map((e) => e.id)).toEqual(["e1", "e4"]);
    expect(filterEdgesByAct(edges, "Act 2").map((e) => e.id)).toEqual(["e2", "e4"]);
    expect(filterEdgesByAct(edges, "Act 3").map((e) => e.id)).toEqual(["e3", "e4"]);
  });

  it("validates board, conspiracy link, and relationship evolution Zod schemas", () => {
    expect(
      createBoardSchema.safeParse({
        title: "Act 1 Conspiracy",
        boardType: "conspiracy",
      }).success,
    ).toBe(true);

    expect(
      createConspiracyLinkSchema.safeParse({
        sourceNodeId: "n1",
        targetNodeId: "n2",
        label: "Hidden Alibi",
        visibility: "revealed_later",
      }).success,
    ).toBe(true);

    expect(
      createRelationshipEvolutionSchema.safeParse({
        actOrSceneRef: "Act 2",
        relationshipType: "Betrayal",
        emotionalStatus: "Hostile",
        isSecret: true,
        sortOrder: 1,
      }).success,
    ).toBe(true);
  });
});
