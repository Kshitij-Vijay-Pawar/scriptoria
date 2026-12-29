import { z } from "zod";

export const projectFormatSchema = z.enum([
  "feature",
  "short",
  "series",
  "pilot",
]);

export const projectStatusSchema = z.enum(["active", "archived"]);

export const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(160, "Title must be 160 characters or fewer"),
  logline: z
    .string()
    .trim()
    .max(500, "Logline must be 500 characters or fewer")
    .optional()
    .or(z.literal("")),
  genre: z
    .string()
    .trim()
    .max(60, "Genre must be 60 characters or fewer")
    .optional()
    .or(z.literal("")),
  format: projectFormatSchema.default("feature"),
});

export const updateProjectSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  logline: z.string().trim().max(500).nullable().optional(),
  genre: z.string().trim().max(60).nullable().optional(),
  format: projectFormatSchema.optional(),
  status: projectStatusSchema.optional(),
  coverImageUrl: z.string().url().nullable().optional(),
});

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: projectStatusSchema.optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
