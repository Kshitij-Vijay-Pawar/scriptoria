import { z } from "zod";

export const memoryTypeSchema = z.enum([
  "canonical",
  "character",
  "scene",
  "conversation",
  "decision",
  "semantic",
]);

export const memoryStatusSchema = z.enum([
  "suggested",
  "approved",
  "rejected",
  "superseded",
]);

export const createCanonicalMemorySchema = z.object({
  memoryType: memoryTypeSchema.default("canonical"),
  content: z.string().trim().min(3, "Fact content is required").max(2000),
  sourceSceneId: z.string().uuid().nullable().optional(),
});

export const updateMemorySchema = z.object({
  status: memoryStatusSchema.optional(),
  content: z.string().trim().min(3).max(2000).optional(),
  memoryType: memoryTypeSchema.optional(),
});

export const continuityCheckRequestSchema = z.object({
  sceneId: z.string().uuid(),
});

export type CreateCanonicalMemoryInput = z.infer<
  typeof createCanonicalMemorySchema
>;
export type UpdateMemoryInput = z.infer<typeof updateMemorySchema>;
