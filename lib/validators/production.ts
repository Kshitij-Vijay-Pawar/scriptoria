import { z } from "zod";

export const createShotSchema = z.object({
  sceneId: z.string().uuid(),
  shotNumber: z.string().trim().min(1).max(32),
  shotSize: z.string().trim().min(1).max(80).default("Medium Shot"),
  cameraAngle: z.string().trim().min(1).max(80).default("Eye Level"),
  cameraMovement: z.string().trim().min(1).max(80).default("Static"),
  lensReference: z.string().max(80).nullable().optional(),
  description: z.string().max(2000).default(""),
  characterIdsJson: z.array(z.string().uuid()).optional().default([]),
  locationId: z.string().uuid().nullable().optional(),
  estimatedDurationSec: z.number().int().min(1).max(3600).nullable().optional(),
  storyboardAssetId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).optional().default(0),
});

export const createCastingEntrySchema = z.object({
  characterId: z.string().uuid(),
  actorName: z.string().trim().min(1).max(160),
  isPreferred: z.boolean().optional().default(false),
  referenceImageAssetId: z.string().uuid().nullable().optional(),
  suitabilityNotes: z.string().max(2000).nullable().optional(),
  status: z
    .enum(["shortlisted", "contacted", "auditioned", "cast", "rejected"])
    .optional()
    .default("shortlisted"),
});

export const createProductionElementSchema = z.object({
  sceneId: z.string().uuid(),
  category: z.enum(["prop", "costume", "vehicle", "extra", "sfx", "special"]),
  name: z.string().trim().min(1).max(160),
  notes: z.string().max(2000).nullable().optional(),
  isAutoExtracted: z.boolean().optional().default(false),
});

export const extendedExportRequestSchema = z.object({
  format: z.enum([
    "txt",
    "docx",
    "character_bible_pdf",
    "location_bible_pdf",
    "movie_bible_pdf",
  ]),
  includeAvatars: z.boolean().optional().default(false),
});
