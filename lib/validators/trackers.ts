import { z } from "zod";

export const sceneMetadataPatchSchema = z.object({
  customTitle: z.string().max(160).nullable().optional(),
  timeOfDay: z.string().max(60).nullable().optional(),
  synopsis: z.string().max(4000).nullable().optional(),
  objective: z.string().max(2000).nullable().optional(),
  conflict: z.string().max(2000).nullable().optional(),
  emotionalTone: z.string().max(120).nullable().optional(),
  storyPurpose: z.string().max(120).nullable().optional(),
  importance: z.enum(["critical", "supporting", "optional"]).optional(),
  estimatedDurationSec: z.number().int().min(0).max(36000).nullable().optional(),
  status: z.enum(["draft", "review", "final"]).optional(),
  sceneNotes: z.string().max(8000).nullable().optional(),
  soundMusicNotes: z.string().max(4000).nullable().optional(),
  attachmentsJson: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1).max(200),
        url: z.string().url(),
      }),
    )
    .optional(),
});

export const createSecretSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional().default(""),
  revealSceneId: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "revealed", "obsolete"]).optional().default("active"),
});

export const upsertSecretKnowledgeSchema = z.object({
  secretId: z.string().uuid(),
  characterId: z.string().uuid(),
  state: z.enum(["knows", "suspects", "unaware"]),
  changedInSceneId: z.string().uuid().nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export const createPlotThreadSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional().default(""),
  startSceneId: z.string().uuid().nullable().optional(),
  resolutionSceneId: z.string().uuid().nullable().optional(),
  status: z
    .enum(["open", "active", "resolved", "abandoned"])
    .optional()
    .default("open"),
  color: z.string().min(4).max(20).optional().default("#1E3A5F"),
});

export const createForeshadowingSchema = z.object({
  setupSceneId: z.string().uuid(),
  setupNote: z.string().trim().min(1).max(2000),
  payoffSceneId: z.string().uuid().nullable().optional(),
  payoffNote: z.string().max(2000).nullable().optional(),
  status: z
    .enum(["planted", "paid_off", "orphaned"])
    .optional()
    .default("planted"),
});

export const createCharacterArcSchema = z.object({
  characterId: z.string().uuid(),
  startingState: z.string().max(1000).optional().default(""),
  turningPointsJson: z
    .array(
      z.object({
        id: z.string().min(1),
        sceneId: z.string().uuid().nullable().optional(),
        label: z.string().min(1).max(160),
        description: z.string().max(1000).default(""),
      }),
    )
    .optional()
    .default([]),
  endingState: z.string().max(1000).optional().default(""),
  arcType: z.string().max(80).optional().default("positive_change"),
});

export const createWorldEntrySchema = z.object({
  category: z.enum([
    "village_city",
    "political_system",
    "educational_system",
    "law_enforcement",
    "family_histories",
    "historical_events",
    "cultural_details",
    "organizations",
    "fictional_geography",
  ]),
  title: z.string().trim().min(1).max(200),
  summary: z.string().max(1000).optional().default(""),
  details: z.string().max(12000).optional().default(""),
  linkedSceneIds: z.array(z.string().uuid()).optional().default([]),
});

export const impactAnalysisRequestSchema = z.object({
  entityType: z.enum(["character", "location", "prop", "world_entry"]),
  entityId: z.string().uuid().optional(),
  entityName: z.string().trim().min(1).max(160),
  attributeName: z.string().trim().min(1).max(120),
  oldValue: z.string().trim().min(1).max(500),
  newValue: z.string().trim().min(1).max(500),
});
