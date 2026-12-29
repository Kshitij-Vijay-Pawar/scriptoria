import { z } from "zod";

export const assetEntityTypeSchema = z.enum([
  "character",
  "scene",
  "location",
  "moodboard",
  "storyboard",
]);

export const assetApprovalStatusSchema = z.enum([
  "draft",
  "approved",
  "archived",
]);

export const updateAssetSchema = z.object({
  approvalStatus: assetApprovalStatusSchema.optional(),
  category: z.string().trim().min(1).max(60).optional(),
  entityType: assetEntityTypeSchema.optional(),
  entityId: z.string().uuid().nullable().optional(),
});

export const generateImageSchema = z.object({
  prompt: z.string().trim().min(3, "Prompt is required").max(2000),
  entityType: assetEntityTypeSchema.default("moodboard"),
  entityId: z.string().uuid().nullable().optional(),
  category: z.string().trim().min(1).max(60).default("concept_art"),
  referenceAssetIds: z.array(z.string().uuid()).max(4).default([]),
});

export const createStoryboardSchema = z.object({
  sceneId: z.string().uuid(),
  title: z.string().trim().min(1, "Title is required").max(160),
});

export const createStoryboardFrameSchema = z.object({
  assetId: z.string().uuid().nullable().optional(),
  shotType: z.string().trim().min(1).max(40).default("WIDE"),
  cameraMovement: z.string().trim().max(80).optional().or(z.literal("")),
  actionNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  dialogueExcerpt: z.string().trim().max(500).optional().or(z.literal("")),
  durationSeconds: z.number().int().min(1).max(600).nullable().optional(),
});

export const reorderFramesSchema = z.object({
  orderedFrameIds: z.array(z.string().uuid()).min(1),
});

export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type GenerateImageInput = z.infer<typeof generateImageSchema>;
export type CreateStoryboardInput = z.infer<typeof createStoryboardSchema>;
export type CreateStoryboardFrameInput = z.infer<
  typeof createStoryboardFrameSchema
>;
