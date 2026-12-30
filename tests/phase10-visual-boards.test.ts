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
import {
  buildExcalidrawStateFromSpec,
  buildStructuredGraphStateFromSpec,
} from "@/lib/boards/ai-board-layout";
import { parseCopilotMessage } from "@/lib/ai/copilot-actions";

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

  it("builds valid Excalidraw and Structured Graph states from AI /draw specs and parses board actions", () => {
    const spec = {
      mode: "replace" as const,
      nodes: [
        { id: "n1", label: "Act I Inciting Incident", group: "Act I", color: "blue" as const },
        { id: "n2", label: "Midpoint Twist", group: "Act II", shape: "diamond" as const, color: "rose" as const },
      ],
      edges: [{ from: "n1", to: "n2", label: "escalates to", dashed: true }],
    };

    const excalidrawState = buildExcalidrawStateFromSpec(spec);
    const elements = excalidrawState.elements as Array<{
      type: string;
      index: string;
    }>;
    expect(elements.some((e) => e.type === "rectangle")).toBe(true);
    expect(elements.some((e) => e.type === "diamond")).toBe(true);
    expect(elements.some((e) => e.type === "arrow")).toBe(true);
    expect(elements.every((e) => typeof e.index === "string" && e.index.startsWith("a"))).toBe(true);

    const pendingBatch = excalidrawState.pendingSkeletonBatch as {
      id: string;
      skeletons: Array<{ type: string }>;
    };
    expect(pendingBatch.skeletons.length).toBeGreaterThanOrEqual(3);

    // Also verify relaxed JSON (trailing commas + single object) parses cleanly
    const relaxedParsed = parseCopilotMessage(
      [
        "I am proposing to draw a relationship map.",
        "```scriptoria-actions",
        `{
          "type": "update_board",
          "boardId": "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
          "summary": "Draw relationship map",
          "drawing": {
            "nodes": [
              { "id": "n1", "label": "Rudra", "color": "red", },
            ],
          },
        }`,
        "```",
      ].join("\n"),
    );
    expect(relaxedParsed.actions).toHaveLength(1);
    expect(relaxedParsed.actions[0]?.type).toBe("update_board");

    const graphState = buildStructuredGraphStateFromSpec(spec) as {
      nodes: Array<{ label: string }>;
      edges: Array<{ relationshipType: string; isSecret?: boolean }>;
    };
    expect(graphState.nodes).toHaveLength(2);
    expect(graphState.edges).toHaveLength(1);
    expect(graphState.edges[0]?.isSecret).toBe(true);

    const parsed = parseCopilotMessage(
      [
        "Proposed board drawing:",
        "```scriptoria-actions",
        JSON.stringify([
          {
            type: "create_board",
            title: "Act I Conspiracy",
            boardType: "conspiracy",
            drawing: spec,
            summary: "Create conspiracy board with Act I & II beats",
          },
          {
            type: "delete_board",
            boardId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
            boardTitle: "Old Scratchpad",
            summary: "Remove obsolete scratchpad",
          },
        ]),
        "```",
      ].join("\n"),
    );

    expect(parsed.actions.map((a) => a.type)).toEqual([
      "create_board",
      "delete_board",
    ]);
  });
});
