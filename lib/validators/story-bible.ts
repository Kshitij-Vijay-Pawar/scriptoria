import { z } from "zod";

export const characterRoleSchema = z.enum([
  "protagonist",
  "antagonist",
  "supporting",
  "minor",
]);

export const createCharacterSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  role: characterRoleSchema.default("supporting"),
  age: z.string().trim().max(40).optional().or(z.literal("")),
  logline: z.string().trim().max(300).optional().or(z.literal("")),
  bio: z.string().trim().max(4000).optional().or(z.literal("")),
  traits: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  arc: z.string().trim().max(1000).optional().or(z.literal("")),
  voiceNotes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const updateCharacterSchema = createCharacterSchema.partial();

export const relationshipTypeSchema = z.enum([
  "ally",
  "rival",
  "family",
  "romantic",
  "mentor",
  "other",
]);

export const createRelationshipSchema = z.object({
  characterAId: z.string().uuid(),
  characterBId: z.string().uuid(),
  relationshipType: relationshipTypeSchema.default("ally"),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  dynamicArc: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const updateRelationshipSchema = createRelationshipSchema.partial();

export const interiorExteriorSchema = z.enum(["INT", "EXT", "INT/EXT"]);

export const createLocationSchema = z.object({
  name: z.string().trim().min(1, "Location name is required").max(160),
  interiorExterior: interiorExteriorSchema.default("INT"),
  timeOfDayDefault: z.string().trim().max(40).optional().or(z.literal("")),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  atmosphereNotes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const updateLocationSchema = createLocationSchema.partial();

export const createPropSchema = z.object({
  name: z.string().trim().min(1, "Prop name is required").max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  significance: z.string().trim().max(1000).optional().or(z.literal("")),
  ownerCharacterId: z.string().uuid().nullable().optional(),
});

export const updatePropSchema = createPropSchema.partial();

export const createTimelineEventSchema = z.object({
  title: z.string().trim().min(1, "Event title is required").max(180),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  storyDate: z.string().trim().max(80).optional().or(z.literal("")),
  orderIndex: z.number().int().min(0).optional(),
  linkedSceneId: z.string().uuid().nullable().optional(),
});

export const updateTimelineEventSchema = createTimelineEventSchema.partial();

export const reorderTimelineSchema = z.object({
  orderedEventIds: z.array(z.string().uuid()).min(1),
});

export type CreateCharacterInput = z.infer<typeof createCharacterSchema>;
export type UpdateCharacterInput = z.infer<typeof updateCharacterSchema>;
export type CreateRelationshipInput = z.infer<typeof createRelationshipSchema>;
export type UpdateRelationshipInput = z.infer<typeof updateRelationshipSchema>;
export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
export type CreatePropInput = z.infer<typeof createPropSchema>;
export type UpdatePropInput = z.infer<typeof updatePropSchema>;
export type CreateTimelineEventInput = z.infer<typeof createTimelineEventSchema>;
export type UpdateTimelineEventInput = z.infer<typeof updateTimelineEventSchema>;
