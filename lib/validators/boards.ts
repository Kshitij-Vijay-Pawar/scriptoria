import { z } from "zod";
import { RELATIONSHIP_TYPES } from "@/lib/db/schema/boards";

export const visualBoardTypeSchema = z.enum([
  "main",
  "relationship",
  "conspiracy",
  "timeline",
  "flowchart",
  "character",
  "location",
  "mood",
  "scene",
  "prop",
  "costume",
  "story_arc",
]);

export const visualBoardEngineSchema = z.enum([
  "tldraw",
  "reactflow",
  "timeline",
]);

export const conspiracyVisibilitySchema = z.enum([
  "audience",
  "protagonist",
  "writer_only",
  "revealed_later",
]);

export const createBoardSchema = z.object({
  title: z.string().trim().min(1).max(160),
  boardType: visualBoardTypeSchema,
  engine: visualBoardEngineSchema.optional(),
  actId: z.string().uuid().nullable().optional(),
  canvasStateJson: z.record(z.string(), z.unknown()).optional(),
});

export const updateBoardSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  canvasStateJson: z.record(z.string(), z.unknown()).optional(),
});

export const createConspiracyLinkSchema = z.object({
  sourceNodeId: z.string().min(1).max(120),
  targetNodeId: z.string().min(1).max(120),
  label: z.string().trim().min(1).max(160),
  note: z.string().max(2000).optional(),
  visibility: conspiracyVisibilitySchema.default("writer_only"),
  revealSceneId: z.string().uuid().nullable().optional(),
});

export const createRelationshipEvolutionSchema = z.object({
  actOrSceneRef: z.string().trim().min(1).max(80),
  relationshipType: z.enum(RELATIONSHIP_TYPES),
  emotionalStatus: z.string().trim().min(1).max(80).default("Neutral"),
  isSecret: z.boolean().default(false),
  notes: z.string().max(2000).optional(),
  sortOrder: z.number().int().min(0).default(0),
});
