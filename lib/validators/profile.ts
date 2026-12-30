import { z } from "zod";

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(80, "Display name must be 80 characters or fewer")
    .optional(),
  handle: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, "").toLowerCase())
    .refine(
      (v) => v === "" || /^[a-z0-9_]{3,30}$/.test(v),
      "Username must be 3–30 characters using only letters, numbers, and underscores",
    )
    .nullable()
    .optional(),
  bio: z
    .string()
    .trim()
    .max(300, "Bio must be 300 characters or fewer")
    .nullable()
    .optional(),
  websiteUrl: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^https?:\/\/.+/.test(v),
      "Website must start with http:// or https://",
    )
    .nullable()
    .optional(),
  isPublic: z.boolean().optional(),
  avatarUrl: z.string().url("Must be a valid URL").nullable().optional(),
  preferredTheme: z.enum(["ink-on-paper", "darkroom"]).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
