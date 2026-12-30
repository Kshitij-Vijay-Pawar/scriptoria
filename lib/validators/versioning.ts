import { z } from "zod";

export const pushCommitSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Commit message is required")
    .max(200),
  description: z.string().trim().max(4000).optional().default(""),
});

export const testAiKeySchema = z.object({
  provider: z.enum(["gemini", "openai", "anthropic", "openrouter", "custom"]),
  apiKey: z.string().trim().min(6, "API key is too short"),
  baseUrl: z.string().url().optional().or(z.literal("")),
});
