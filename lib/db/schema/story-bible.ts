import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { projects } from "./projects";
import { scenes } from "./screenplay";

export const characters = pgTable(
  "characters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role")
      .$type<"protagonist" | "antagonist" | "supporting" | "minor">()
      .notNull()
      .default("supporting"),
    age: text("age"),
    logline: text("logline"),
    bio: text("bio"),
    traits: jsonb("traits").$type<string[]>().notNull().default([]),
    arc: text("arc"),
    voiceNotes: text("voice_notes"),
    motivation: text("motivation"),
    goals: text("goals"),
    fears: text("fears"),
    strengths: text("strengths"),
    weaknesses: text("weaknesses"),
    secrets: text("secrets"),
    dialogueStyle: text("dialogue_style"),
    introSceneId: uuid("intro_scene_id"),
    finalSceneId: uuid("final_scene_id"),
    visualStudioJson: jsonb("visual_studio_json")
      .$type<{
        canonicalAssetId?: string | null;
        views?: { front?: string; side?: string; back?: string };
        expressions?: string[];
        costumes?: string[];
        hairstyles?: string[];
        ageVariations?: string[];
        accessories?: string[];
      }>()
      .notNull()
      .default({}),
    portraitAssetId: uuid("portrait_asset_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("characters_project_id_idx").on(table.projectId)],
);

export const characterRelationships = pgTable(
  "character_relationships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    characterAId: uuid("character_a_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    characterBId: uuid("character_b_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    relationshipType: text("relationship_type")
      .$type<"ally" | "rival" | "family" | "romantic" | "mentor" | "other">()
      .notNull()
      .default("ally"),
    description: text("description"),
    dynamicArc: text("dynamic_arc"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("char_rel_project_id_idx").on(table.projectId)],
);

export const locations = pgTable(
  "locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    interiorExterior: text("interior_exterior")
      .$type<"INT" | "EXT" | "INT/EXT">()
      .notNull()
      .default("INT"),
    timeOfDayDefault: text("time_of_day_default"),
    description: text("description"),
    atmosphereNotes: text("atmosphere_notes"),
    referenceAssetId: uuid("reference_asset_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("locations_project_id_idx").on(table.projectId)],
);

export const props = pgTable(
  "props",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    significance: text("significance"),
    ownerCharacterId: uuid("owner_character_id").references(
      () => characters.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("props_project_id_idx").on(table.projectId)],
);

export const timelineEvents = pgTable(
  "timeline_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    storyDate: text("story_date"),
    orderIndex: integer("order_index").notNull().default(0),
    linkedSceneId: uuid("linked_scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("timeline_events_project_id_idx").on(table.projectId)],
);

export const sceneCharacters = pgTable(
  "scene_characters",
  {
    sceneId: uuid("scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    isAutoDetected: boolean("is_auto_detected").notNull().default(true),
  },
  (table) => [primaryKey({ columns: [table.sceneId, table.characterId] })],
);

export const sceneLocations = pgTable(
  "scene_locations",
  {
    sceneId: uuid("scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    isAutoDetected: boolean("is_auto_detected").notNull().default(true),
  },
  (table) => [primaryKey({ columns: [table.sceneId, table.locationId] })],
);

export type Character = typeof characters.$inferSelect;
export type CharacterRelationship = typeof characterRelationships.$inferSelect;
export type Location = typeof locations.$inferSelect;
export type PropItem = typeof props.$inferSelect;
export type TimelineEvent = typeof timelineEvents.$inferSelect;
