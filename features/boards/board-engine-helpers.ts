import type {
  ConspiracyVisibility,
  VisualBoardEngine,
  VisualBoardType,
} from "@/lib/db/schema/boards";

export interface BoardTypeMeta {
  type: VisualBoardType;
  label: string;
  engine: VisualBoardEngine;
  description: string;
}

export const BOARD_TYPE_CATALOG: BoardTypeMeta[] = [
  {
    type: "main",
    label: "Main Story Board",
    engine: "tldraw",
    description: "Infinite freeform canvas for scenes, notes, images & groups",
  },
  {
    type: "relationship",
    label: "Character Relationship Map",
    engine: "reactflow",
    description: "Structured character graph with Act-by-Act evolution scrubbing",
  },
  {
    type: "conspiracy",
    label: "Conspiracy Board",
    engine: "tldraw",
    description: "Red-string investigation corkboard with visibility badges",
  },
  {
    type: "timeline",
    label: "Story Timeline Board",
    engine: "timeline",
    description: "Chronological Act/Sequence swimlanes synced with screenplay order",
  },
  {
    type: "flowchart",
    label: "Plot Flowchart Board",
    engine: "reactflow",
    description: "Cause-and-effect branches, decisions, and twist markers",
  },
  {
    type: "story_arc",
    label: "Story Arc Board",
    engine: "reactflow",
    description: "Character and thematic arcs across acts",
  },
  {
    type: "character",
    label: "Character Board",
    engine: "tldraw",
    description: "Visual character dossiers & appearance badges",
  },
  {
    type: "location",
    label: "Location Board",
    engine: "tldraw",
    description: "Visual location scouting & linked scene counts",
  },
  {
    type: "mood",
    label: "Mood Board",
    engine: "tldraw",
    description: "Color palettes, visual tone, and cinematography references",
  },
  {
    type: "scene",
    label: "Scene Board",
    engine: "timeline",
    description: "Index-card scene board across sequences",
  },
  {
    type: "prop",
    label: "Prop Board",
    engine: "tldraw",
    description: "Key story objects, clues, and continuity references",
  },
  {
    type: "costume",
    label: "Costume Board",
    engine: "tldraw",
    description: "Wardrobe references per character & act",
  },
];

export function resolveEngineForBoardType(
  boardType: VisualBoardType,
): VisualBoardEngine {
  const found = BOARD_TYPE_CATALOG.find((b) => b.type === boardType);
  return found?.engine ?? "tldraw";
}

export const CONSPIRACY_VISIBILITY_LABELS: Record<
  ConspiracyVisibility,
  { label: string; color: string }
> = {
  audience: { label: "Known to Audience", color: "#1f7a54" },
  protagonist: { label: "Known to Protagonist", color: "#1e3a5f" },
  writer_only: { label: "Known Only to Writer", color: "#b44c32" },
  revealed_later: { label: "Secret Revealed Later", color: "#b45309" },
};

export type FreeformShapeType =
  | "rectangle"
  | "circle"
  | "diamond"
  | "triangle"
  | "pill";

export interface FreeformItem {
  id: string;
  kind:
    | "sticky"
    | "text"
    | "shape"
    | "character"
    | "location"
    | "image"
    | "frame";
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  body?: string;
  color?: string;
  strokeColor?: string;
  textColor?: string;
  shapeType?: FreeformShapeType;
  fontSize?: number;
  fontWeight?: "normal" | "bold";
  imageUrl?: string | null;
  avatarUrl?: string | null;
  entityId?: string;
  visibility?: ConspiracyVisibility;
}

export interface FreeformConnector {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  color?: string;
  visibility?: ConspiracyVisibility;
}

export interface FreeformCanvasState {
  items: FreeformItem[];
  connectors: FreeformConnector[];
  zoom: number;
  panX: number;
  panY: number;
}

export interface GraphNodeData {
  id: string;
  kind: "character" | "location" | "decision" | "event" | "twist";
  x: number;
  y: number;
  label: string;
  subtitle?: string;
  badge?: string;
  avatarUrl?: string | null;
  appearanceCount?: number;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  relationshipType: string;
  emotionalStatus?: string;
  isSecret?: boolean;
  actRef?: string;
  notes?: string;
}

export interface StructuredGraphState {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

/**
 * Pure helper: filters graph edges for a given Act scrubber selection.
 * `"ALL"` returns all edges; `"Act 1"`, `"Act 2"`, `"Act 3"` returns edges matching that act or unscoped edges.
 */
export function filterEdgesByAct(
  edges: GraphEdgeData[],
  actFilter: string,
): GraphEdgeData[] {
  if (!actFilter || actFilter === "ALL") return edges;
  const norm = actFilter.trim().toLowerCase();
  return edges.filter(
    (e) => !e.actRef || e.actRef.trim().toLowerCase() === norm,
  );
}
