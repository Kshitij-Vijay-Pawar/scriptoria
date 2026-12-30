import { z } from "zod";

export const copilotActionTypeSchema = z.enum([
  "chat",
  "continue_scene",
  "polish_dialogue",
  "beat_sheet",
  "scene_critique",
  "continue",
  "rewrite",
  "expand",
  "shorten",
  "improve",
  "translate",
  "alternative",
  "dialogue",
  "emotion",
  "tension",
  "realism",
  "cinematic",
]);

export const copilotStreamRequestSchema = z.object({
  projectId: z.string().uuid(),
  sceneId: z.string().uuid(),
  conversationId: z.string().uuid().optional(),
  actionType: copilotActionTypeSchema.default("chat"),
  prompt: z.string().trim().max(4000).default(""),
  selectedText: z.string().trim().max(4000).optional(),
});

export const aiConversationCategorySchema = z.enum([
  "general",
  "character",
  "scene",
  "plot",
  "dialogue",
  "research",
  "ending_twists",
  "continuity",
  "visual",
]);

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(200),
  category: aiConversationCategorySchema.default("general"),
  sceneId: z.string().uuid().nullable().optional(),
  contextConfigJson: z
    .object({
      includeCurrentScene: z.boolean().optional(),
      selectedCharacterIds: z.array(z.string().uuid()).optional(),
      selectedLocationIds: z.array(z.string().uuid()).optional(),
      includeStoryBible: z.boolean().optional(),
      includePreviousConversations: z.boolean().optional(),
      includeTimeline: z.boolean().optional(),
      selectedMemoryIds: z.array(z.string().uuid()).optional(),
    })
    .optional()
    .default({}),
});

export const sendConversationMessageSchema = z.object({
  content: z.string().trim().min(1).max(8000),
  contextConfig: z
    .object({
      includeCurrentScene: z.boolean().optional(),
      selectedCharacterIds: z.array(z.string().uuid()).optional(),
      selectedLocationIds: z.array(z.string().uuid()).optional(),
      includeStoryBible: z.boolean().optional(),
      includePreviousConversations: z.boolean().optional(),
      includeTimeline: z.boolean().optional(),
      selectedMemoryIds: z.array(z.string().uuid()).optional(),
    })
    .optional(),
});

export const imageStudioGenerationTypeSchema = z.enum([
  "character_portrait",
  "character_costume",
  "facial_expression",
  "location",
  "scene_concept",
  "storyboard_frame",
  "prop",
  "vehicle",
  "poster",
  "moodboard",
]);

export const imageStudioGenerateSchema = z.object({
  generationType: imageStudioGenerationTypeSchema,
  entityType: z.enum(["character", "scene", "moodboard", "storyboard"]).default("character"),
  entityId: z.string().uuid().nullable().optional(),
  prompt: z.string().trim().min(1).max(4000),
  aspectRatio: z.enum(["1:1", "16:9", "9:16", "4:3", "3:4"]).default("16:9"),
  style: z.string().max(120).optional().default("cinematic film still"),
  lighting: z.string().max(120).optional().default("naturalistic"),
  cameraAngle: z.string().max(120).optional().default("medium shot"),
  model: z.string().max(120).optional().default("gemini-2.5-flash-image"),
  referenceAssetIds: z.array(z.string().uuid()).optional().default([]),
});

export type CopilotActionType = z.infer<typeof copilotActionTypeSchema>;
export type CopilotStreamRequest = z.infer<typeof copilotStreamRequestSchema>;
export type ImageStudioGenerationType = z.infer<typeof imageStudioGenerationTypeSchema>;
