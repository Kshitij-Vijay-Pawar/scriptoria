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

export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type GenerateImageInput = z.infer<typeof generateImageSchema>;
