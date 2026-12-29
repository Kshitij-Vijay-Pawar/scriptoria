import { z } from "zod";

export const byokProviderSchema = z.enum([
  "gemini",
  "openai",
  "anthropic",
  "openrouter",
  "custom",
]);

export const createApiKeySchema = z.object({
  provider: byokProviderSchema,
  label: z.string().trim().min(1, "Label is required").max(80),
  apiKey: z.string().trim().min(8, "API key is too short").max(500),
  baseUrl: z.string().url().optional().or(z.literal("")),
});

export const publishLaunchSchema = z.object({
  projectId: z.string().uuid(),
  scriptId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  logline: z.string().trim().max(500).optional().or(z.literal("")),
  genre: z.string().trim().max(60).optional().or(z.literal("")),
  licenseType: z.enum(["free_to_film", "read_only"]).default("read_only"),
});

export const createFeedPostSchema = z.object({
  content: z.string().trim().min(1, "Post cannot be empty").max(1000),
  launchId: z.string().uuid().nullable().optional(),
});

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
export type PublishLaunchInput = z.infer<typeof publishLaunchSchema>;
export type CreateFeedPostInput = z.infer<typeof createFeedPostSchema>;
