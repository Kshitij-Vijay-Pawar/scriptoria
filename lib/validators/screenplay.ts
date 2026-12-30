import { z } from "zod";

export const createScriptSchema = z.object({
  title: z.string().trim().min(1, "Script title is required").max(180),
  subtitle: z.string().trim().max(180).optional(),
  writtenBy: z.string().trim().max(120).optional(),
  contactInfo: z.string().trim().max(300).optional(),
});

export const updateScriptSchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  subtitle: z.string().trim().max(180).nullable().optional(),
  writtenBy: z.string().trim().max(120).optional(),
  contactInfo: z.string().trim().max(300).nullable().optional(),
  draftNumber: z.number().int().min(1).optional(),
});

export const createActSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

export const createSequenceSchema = z.object({
  actId: z.string().uuid(),
  title: z.string().trim().min(1).max(120).optional(),
});

export const createSceneSchema = z.object({
  actId: z.string().uuid(),
  sequenceId: z.string().uuid(),
  heading: z.string().trim().min(1).max(200).default("INT. UNTITLED - DAY"),
  synopsis: z.string().trim().max(500).optional(),
  screenplayBlocks: z.record(z.string(), z.unknown()).optional(),
});

export const updateSceneSchema = z.object({
  heading: z.string().trim().min(1).max(200).optional(),
  synopsis: z.string().trim().max(500).nullable().optional(),
  sceneNumber: z.string().trim().max(24).nullable().optional(),
  screenplayBlocks: z.record(z.string(), z.unknown()),
  expectedVersion: z.number().int().min(1),
});

export const reorderScenesSchema = z.object({
  orderedScenes: z
    .array(
      z.object({
        id: z.string().uuid(),
        actId: z.string().uuid().optional(),
        sequenceId: z.string().uuid().optional(),
        orderIndex: z.number().int().min(0),
      }),
    )
    .min(1),
});

export const createSceneVersionSchema = z.object({
  reason: z
    .enum(["manual", "autosave_checkpoint", "pre_ai_replace", "restore"])
    .default("manual"),
});

export const exportPdfSchema = z.object({
  scriptId: z.string().uuid(),
  includeTitlePage: z.boolean().default(true),
  includeSceneNumbers: z.boolean().default(false),
  includeNotes: z.boolean().default(false),
  includeHeadings: z.boolean().default(true),
  includeShots: z.boolean().default(true),
  includeTransitions: z.boolean().default(true),
  includeParentheticals: z.boolean().default(true),
});

export type CreateScriptInput = z.infer<typeof createScriptSchema>;
export type UpdateScriptInput = z.infer<typeof updateScriptSchema>;
export type CreateActInput = z.infer<typeof createActSchema>;
export type CreateSequenceInput = z.infer<typeof createSequenceSchema>;
export type CreateSceneInput = z.infer<typeof createSceneSchema>;
export type UpdateSceneInput = z.infer<typeof updateSceneSchema>;
export type ReorderScenesInput = z.infer<typeof reorderScenesSchema>;
export type ExportPdfInput = z.infer<typeof exportPdfSchema>;
