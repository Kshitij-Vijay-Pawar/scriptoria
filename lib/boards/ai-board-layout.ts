import type {
  GraphEdgeData,
  GraphNodeData,
  StructuredGraphState,
} from "@/features/boards/board-engine-helpers";

export type BoardDrawColor =
  | "blue"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "slate";

export interface BoardDrawNode {
  id: string;
  label: string;
  subtitle?: string;
  shape?: "rectangle" | "diamond" | "ellipse" | "sticky" | "text";
  color?: string;
  group?: string;
  x?: number;
  y?: number;
  kind?: "character" | "event" | "decision" | "twist";
  badge?: string;
}

export interface BoardDrawEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
  color?: string;
}

export interface BoardDrawingSpec {
  mode?: "append" | "replace";
  nodes: BoardDrawNode[];
  edges?: BoardDrawEdge[];
}

export interface PendingExcalidrawSkeletonBatch {
  id: string;
  mode: "append" | "replace";
  skeletons: Record<string, unknown>[];
}

const COLOR_PALETTE: Record<
  BoardDrawColor,
  { stroke: string; bg: string }
> = {
  blue: { stroke: "#1971c2", bg: "#d0ebff" },
  emerald: { stroke: "#2b8a3e", bg: "#d3f9d8" },
  amber: { stroke: "#e67700", bg: "#fff3bf" },
  rose: { stroke: "#c92a2a", bg: "#ffe3e3" },
  violet: { stroke: "#6741d9", bg: "#e5dbff" },
  slate: { stroke: "#343a40", bg: "#f1f3f5" },
};

export function normalizeDrawColor(raw?: string, fallback: BoardDrawColor = "blue"): BoardDrawColor {
  if (!raw) return fallback;
  const c = raw.trim().toLowerCase();
  if (c === "blue" || c === "cyan" || c === "sky" || c === "indigo" || c === "primary") return "blue";
  if (c === "emerald" || c === "green" || c === "teal" || c === "lime") return "emerald";
  if (c === "amber" || c === "yellow" || c === "orange" || c === "gold") return "amber";
  if (c === "rose" || c === "red" || c === "pink" || c === "crimson" || c === "danger") return "rose";
  if (c === "violet" || c === "purple" || c === "magenta") return "violet";
  if (c === "slate" || c === "gray" || c === "grey" || c === "black" || c === "neutral") return "slate";
  return fallback;
}

export function normalizeDrawShape(
  raw?: string,
): "rectangle" | "diamond" | "ellipse" | "sticky" | "text" {
  if (!raw) return "rectangle";
  const s = raw.trim().toLowerCase();
  if (s === "diamond" || s === "decision" || s === "rhombus") return "diamond";
  if (s === "ellipse" || s === "circle" || s === "oval") return "ellipse";
  if (s === "sticky" || s === "note" || s === "card" || s === "postit") return "sticky";
  if (s === "text" || s === "label" || s === "heading") return "text";
  return "rectangle";
}

function stableSeed(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (Math.abs(hash) % 2_000_000_000) + 1;
}

/**
 * Generates monotonic fractional-style string indices ("a000", "a001", ...)
 * required by Excalidraw v0.18+ for z-order validation.
 */
function makeFractionalIndex(order: number): string {
  return `a${order.toString(36).padStart(4, "0")}`;
}

function makeExcalidrawBase(
  id: string,
  type: string,
  indexOrder: number,
  x: number,
  y: number,
  width: number,
  height: number,
  strokeColor: string,
  backgroundColor: string,
): Record<string, unknown> {
  return {
    id,
    type,
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor,
    backgroundColor,
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: makeFractionalIndex(indexOrder),
    roundness: type === "rectangle" ? { type: 3 } : null,
    seed: stableSeed(id),
    version: 2,
    versionNonce: stableSeed(`${id}:v2`),
    isDeleted: false,
    boundElements: [],
    updated: Date.now(),
    link: null,
    locked: false,
  };
}

function makeExcalidrawText(params: {
  id: string;
  indexOrder: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize?: number;
  strokeColor?: string;
  containerId?: string | null;
  textAlign?: "left" | "center" | "right";
}): Record<string, unknown> {
  const fontSize = params.fontSize ?? 16;
  return {
    ...makeExcalidrawBase(
      params.id,
      "text",
      params.indexOrder,
      params.x,
      params.y,
      params.width,
      params.height,
      params.strokeColor ?? "#1e1e1e",
      "transparent",
    ),
    roundness: null,
    text: params.text,
    fontSize,
    fontFamily: 1,
    textAlign: params.textAlign ?? "center",
    verticalAlign: params.containerId ? "middle" : "top",
    containerId: params.containerId ?? null,
    originalText: params.text,
    autoResize: true,
    lineHeight: 1.25,
  };
}

function computeNodePositions(
  nodes: BoardDrawNode[],
  yOffset: number,
): Map<string, { x: number; y: number; width: number; height: number; group?: string }> {
  const positions = new Map<
    string,
    { x: number; y: number; width: number; height: number; group?: string }
  >();

  const groups = new Map<string, BoardDrawNode[]>();
  const groupOrder: string[] = [];

  for (const node of nodes) {
    const key = node.group?.trim() || "__default__";
    if (!groups.has(key)) {
      groups.set(key, []);
      groupOrder.push(key);
    }
    groups.get(key)!.push(node);
  }

  const hasExplicitGroups =
    groupOrder.length > 1 ||
    (groupOrder.length === 1 && groupOrder[0] !== "__default__");

  if (hasExplicitGroups) {
    const colWidth = 310;
    const rowHeight = 155;
    groupOrder.forEach((groupKey, colIdx) => {
      const colNodes = groups.get(groupKey) ?? [];
      colNodes.forEach((node, rowIdx) => {
        const shape = normalizeDrawShape(node.shape);
        const width = shape === "diamond" ? 210 : 230;
        const height = shape === "diamond" ? 120 : node.subtitle ? 96 : 76;
        const x = typeof node.x === "number" ? node.x : 80 + colIdx * colWidth;
        const y =
          typeof node.y === "number"
            ? node.y + yOffset
            : yOffset + 100 + rowIdx * rowHeight;
        positions.set(node.id, { x, y, width, height, group: groupKey });
      });
    });
  } else {
    const cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(nodes.length))));
    const colWidth = 300;
    const rowHeight = 160;
    nodes.forEach((node, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const shape = normalizeDrawShape(node.shape);
      const width = shape === "diamond" ? 210 : 230;
      const height = shape === "diamond" ? 120 : node.subtitle ? 96 : 76;
      const x = typeof node.x === "number" ? node.x : 80 + col * colWidth;
      const y =
        typeof node.y === "number"
          ? node.y + yOffset
          : yOffset + 80 + row * rowHeight;
      positions.set(node.id, { x, y, width, height });
    });
  }

  return positions;
}

/**
 * Builds Excalidraw state from a declarative `BoardDrawingSpec`.
 * Produces both:
 * 1) `pendingSkeletonBatch` for client-side `convertToExcalidrawElements` (exact text measurement + arrow binding), and
 * 2) complete valid fallback `elements` with fractional indices.
 */
export function buildExcalidrawStateFromSpec(
  spec: BoardDrawingSpec,
  existingState?: Record<string, unknown>,
): Record<string, unknown> {
  const existingElements = Array.isArray(existingState?.elements)
    ? (existingState.elements as Record<string, unknown>[]).filter(
        (el) => !el.isDeleted,
      )
    : [];

  const mode: "append" | "replace" =
    (spec.mode ?? "append") === "replace" ? "replace" : "append";
  const isAppend = mode === "append" && existingElements.length > 0;

  let yOffset = 0;
  if (isAppend) {
    let maxY = 0;
    for (const el of existingElements) {
      const ey = typeof el.y === "number" ? el.y : 0;
      const eh = typeof el.height === "number" ? el.height : 0;
      if (ey + eh > maxY) maxY = ey + eh;
    }
    yOffset = maxY > 0 ? maxY + 140 : 0;
  }

  const batchId = `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const positions = computeNodePositions(spec.nodes, yOffset);

  const skeletons: Record<string, unknown>[] = [];
  const newElements: Record<string, unknown>[] = [];
  let nextOrder = isAppend ? existingElements.length + 10 : 1;

  const shapeIdMap = new Map<string, string>();
  const shapeElementMap = new Map<string, Record<string, unknown>>();

  // 1. Group column headers
  const emittedGroups = new Set<string>();
  for (const node of spec.nodes) {
    const groupName = node.group?.trim();
    if (!groupName || emittedGroups.has(groupName)) continue;
    emittedGroups.add(groupName);
    const pos = positions.get(node.id);
    if (!pos) continue;

    const grpId = `${batchId}-grp-${emittedGroups.size}`;
    skeletons.push({
      type: "text",
      id: grpId,
      x: pos.x,
      y: pos.y - 46,
      text: groupName.toUpperCase(),
      fontSize: 18,
      strokeColor: "#495057",
    });

    newElements.push(
      makeExcalidrawText({
        id: grpId,
        indexOrder: nextOrder++,
        text: groupName.toUpperCase(),
        x: pos.x,
        y: pos.y - 46,
        width: pos.width,
        height: 28,
        fontSize: 18,
        strokeColor: "#495057",
        textAlign: "left",
      }),
    );
  }

  // 2. Node shapes + labels
  for (const node of spec.nodes) {
    const pos = positions.get(node.id);
    if (!pos) continue;

    const shape = normalizeDrawShape(node.shape);
    const colorKey = normalizeDrawColor(
      node.color,
      shape === "sticky" ? "amber" : "blue",
    );
    const palette = COLOR_PALETTE[colorKey];
    const shapeId = `${batchId}-node-${node.id}`;
    const textId = `${batchId}-txt-${node.id}`;
    const fullText = node.subtitle
      ? `${node.label}\n${node.subtitle}`
      : node.label;

    if (shape === "text") {
      skeletons.push({
        type: "text",
        id: shapeId,
        x: pos.x,
        y: pos.y,
        text: fullText,
        fontSize: 16,
        strokeColor: palette.stroke,
      });

      const textEl = makeExcalidrawText({
        id: shapeId,
        indexOrder: nextOrder++,
        text: fullText,
        x: pos.x,
        y: pos.y,
        width: pos.width,
        height: pos.height,
        fontSize: 16,
        strokeColor: palette.stroke,
        textAlign: "left",
      });
      shapeIdMap.set(node.id, shapeId);
      shapeElementMap.set(node.id, textEl);
      newElements.push(textEl);
      continue;
    }

    const excalidrawType =
      shape === "diamond"
        ? "diamond"
        : shape === "ellipse"
          ? "ellipse"
          : "rectangle";

    skeletons.push({
      type: excalidrawType,
      id: shapeId,
      x: pos.x,
      y: pos.y,
      width: pos.width,
      height: pos.height,
      strokeColor: palette.stroke,
      backgroundColor: palette.bg,
      fillStyle: "solid",
      strokeWidth: 2,
      roundness: excalidrawType === "rectangle" ? { type: 3 } : null,
      label: {
        text: fullText,
        fontSize: node.subtitle ? 14 : 16,
        strokeColor: "#1e1e1e",
      },
    });

    const shapeEl = makeExcalidrawBase(
      shapeId,
      excalidrawType,
      nextOrder++,
      pos.x,
      pos.y,
      pos.width,
      pos.height,
      palette.stroke,
      palette.bg,
    );
    (shapeEl.boundElements as Array<{ id: string; type: string }>).push({
      id: textId,
      type: "text",
    });

    const textEl = makeExcalidrawText({
      id: textId,
      indexOrder: nextOrder++,
      text: fullText,
      x: pos.x + 12,
      y: pos.y + 16,
      width: pos.width - 24,
      height: pos.height - 32,
      fontSize: node.subtitle ? 14 : 16,
      strokeColor: "#1e1e1e",
      containerId: shapeId,
      textAlign: "center",
    });

    shapeIdMap.set(node.id, shapeId);
    shapeElementMap.set(node.id, shapeEl);
    newElements.push(shapeEl, textEl);
  }

  // 3. Connecting arrows
  for (let i = 0; i < (spec.edges ?? []).length; i++) {
    const edge = spec.edges![i]!;
    const fromPos = positions.get(edge.from);
    const toPos = positions.get(edge.to);
    const fromShapeId = shapeIdMap.get(edge.from);
    const toShapeId = shapeIdMap.get(edge.to);
    if (!fromPos || !toPos || !fromShapeId || !toShapeId) continue;

    const startX = fromPos.x + fromPos.width / 2;
    const startY = fromPos.y + fromPos.height / 2;
    const endX = toPos.x + toPos.width / 2;
    const endY = toPos.y + toPos.height / 2;
    const dx = endX - startX;
    const dy = endY - startY;

    const colorKey = normalizeDrawColor(
      edge.color,
      edge.dashed ? "rose" : "slate",
    );
    const palette = COLOR_PALETTE[colorKey];
    const arrowId = `${batchId}-edge-${i}`;

    skeletons.push({
      type: "arrow",
      id: arrowId,
      x: startX,
      y: startY,
      points: [
        [0, 0],
        [dx, dy],
      ],
      strokeColor: palette.stroke,
      strokeWidth: 2,
      strokeStyle: edge.dashed ? "dashed" : "solid",
      start: { id: fromShapeId },
      end: { id: toShapeId },
      ...(edge.label?.trim()
        ? {
            label: {
              text: edge.label.trim(),
              fontSize: 13,
              strokeColor: palette.stroke,
            },
          }
        : {}),
    });

    const arrowEl: Record<string, unknown> = {
      ...makeExcalidrawBase(
        arrowId,
        "arrow",
        nextOrder++,
        startX,
        startY,
        Math.max(1, Math.abs(dx)),
        Math.max(1, Math.abs(dy)),
        palette.stroke,
        "transparent",
      ),
      roundness: { type: 2 },
      strokeStyle: edge.dashed ? "dashed" : "solid",
      points: [
        [0, 0],
        [dx, dy],
      ],
      lastCommittedPoint: null,
      startBinding: { elementId: fromShapeId, focus: 0, gap: 6 },
      endBinding: { elementId: toShapeId, focus: 0, gap: 6 },
      startArrowhead: null,
      endArrowhead: "arrow",
      elbowed: false,
    };

    const fromEl = shapeElementMap.get(edge.from);
    const toEl = shapeElementMap.get(edge.to);
    if (fromEl && Array.isArray(fromEl.boundElements)) {
      (fromEl.boundElements as Array<{ id: string; type: string }>).push({
        id: arrowId,
        type: "arrow",
      });
    }
    if (toEl && Array.isArray(toEl.boundElements)) {
      (toEl.boundElements as Array<{ id: string; type: string }>).push({
        id: arrowId,
        type: "arrow",
      });
    }

    if (edge.label?.trim()) {
      const labelId = `${batchId}-edgetxt-${i}`;
      (arrowEl.boundElements as Array<{ id: string; type: string }>).push({
        id: labelId,
        type: "text",
      });
      newElements.push(
        arrowEl,
        makeExcalidrawText({
          id: labelId,
          indexOrder: nextOrder++,
          text: edge.label.trim(),
          x: startX + dx / 2 - 45,
          y: startY + dy / 2 - 12,
          width: 90,
          height: 24,
          fontSize: 13,
          strokeColor: palette.stroke,
          containerId: arrowId,
          textAlign: "center",
        }),
      );
    } else {
      newElements.push(arrowEl);
    }
  }

  const pendingSkeletonBatch: PendingExcalidrawSkeletonBatch = {
    id: batchId,
    mode,
    skeletons,
  };

  return {
    ...(existingState ?? {}),
    engine: "excalidraw",
    elements: isAppend ? [...existingElements, ...newElements] : newElements,
    pendingSkeletonBatch,
  };
}

/**
 * Converts a declarative AI `BoardDrawingSpec` into `StructuredGraphState`
 * (`nodes[]` + `edges[]`) for relationship/flowchart/story_arc boards.
 */
export function buildStructuredGraphStateFromSpec(
  spec: BoardDrawingSpec,
  existingState?: Record<string, unknown>,
): Record<string, unknown> {
  const prevNodes = Array.isArray(existingState?.nodes)
    ? (existingState.nodes as GraphNodeData[])
    : [];
  const prevEdges = Array.isArray(existingState?.edges)
    ? (existingState.edges as GraphEdgeData[])
    : [];

  const isAppend = (spec.mode ?? "append") === "append" && prevNodes.length > 0;
  let yOffset = 0;
  if (isAppend) {
    const maxY = prevNodes.reduce((m, n) => Math.max(m, n.y), 0);
    yOffset = maxY + 150;
  }

  const batchPrefix = `ai-${Date.now().toString(36)}`;
  const positions = computeNodePositions(spec.nodes, yOffset);
  const idMap = new Map<string, string>();

  const newNodes: GraphNodeData[] = spec.nodes.map((node) => {
    const pos = positions.get(node.id) ?? { x: 100, y: 100 };
    const finalId = `${batchPrefix}-${node.id}`;
    idMap.set(node.id, finalId);
    const validKinds = new Set(["character", "event", "decision", "twist"]);
    const kind =
      node.kind && validKinds.has(node.kind)
        ? node.kind
        : normalizeDrawShape(node.shape) === "diamond"
          ? "decision"
          : "event";
    return {
      id: finalId,
      kind,
      x: pos.x,
      y: pos.y,
      label: node.label,
      badge: node.badge ?? node.group ?? node.subtitle,
      appearanceCount: 0,
    };
  });

  const newEdges: GraphEdgeData[] = [];
  for (let i = 0; i < (spec.edges ?? []).length; i++) {
    const edge = spec.edges![i]!;
    const source = idMap.get(edge.from);
    const target = idMap.get(edge.to);
    if (!source || !target) continue;
    newEdges.push({
      id: `${batchPrefix}-edge-${i}`,
      source,
      target,
      relationshipType: edge.label?.trim() || "Leads to",
      isSecret: Boolean(edge.dashed),
    });
  }

  const nextState: StructuredGraphState = {
    nodes: isAppend ? [...prevNodes, ...newNodes] : newNodes,
    edges: isAppend ? [...prevEdges, ...newEdges] : newEdges,
  };

  return nextState as unknown as Record<string, unknown>;
}
