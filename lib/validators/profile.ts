import { z } from "zod";

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(80, "Display name must be 80 characters or fewer")
    .optional(),
  avatarUrl: z.string().url("Must be a valid URL").nullable().optional(),
  preferredTheme: z.enum(["ink-on-paper", "darkroom"]).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
