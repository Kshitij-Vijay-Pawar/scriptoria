import { z } from "zod";

export const copilotActionTypeSchema = z.enum([
  "chat",
  "continue_scene",
  "polish_dialogue",
  "beat_sheet",
  "scene_critique",
]);

export const copilotStreamRequestSchema = z.object({
  projectId: z.string().uuid(),
  sceneId: z.string().uuid(),
  conversationId: z.string().uuid().optional(),
  actionType: copilotActionTypeSchema.default("chat"),
  prompt: z.string().trim().max(4000).default(""),
  selectedText: z.string().trim().max(4000).optional(),
});

export type CopilotActionType = z.infer<typeof copilotActionTypeSchema>;
export type CopilotStreamRequest = z.infer<typeof copilotStreamRequestSchema>;
