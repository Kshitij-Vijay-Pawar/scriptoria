import { z } from "zod";

export const mentionEntityTypeSchema = z.enum([
  "character",
  "location",
  "prop",
  "event",
  "scene",
]);

export const aliasEntityTypeSchema = z.enum([
  "character",
  "location",
  "prop",
  "event",
]);

export const createAliasSchema = z.object({
  entityType: aliasEntityTypeSchema,
  entityId: z.string().uuid(),
  alias: z.string().trim().min(1).max(80),
});

export const syncSceneMentionsSchema = z.object({
  mentions: z.array(
    z.object({
      entityType: mentionEntityTypeSchema,
      entityId: z.string().uuid(),
      blockId: z.string().max(120).optional(),
    }),
  ),
});

export const createIdeaSchema = z.object({
  title: z.string().trim().min(1).max(160),
  content: z.string().max(5000).optional().default(""),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional().default([]),
});

export const updateIdeaSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  content: z.string().max(5000).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  status: z.enum(["inbox", "promoted", "archived"]).optional(),
});
