import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { projects } from "./projects";
import { scenes } from "./screenplay";
import { characters, locations } from "./story-bible";

export type CastingStatus =
  | "shortlisted"
  | "contacted"
  | "auditioned"
  | "cast"
  | "rejected";

export type ProductionElementCategory =
  | "prop"
  | "costume"
  | "vehicle"
  | "extra"
  | "sfx"
  | "special";

export const shotLists = pgTable(
  "shot_lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sceneId: uuid("scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    shotNumber: text("shot_number").notNull(),
    shotSize: text("shot_size").notNull().default("Medium Shot"),
    cameraAngle: text("camera_angle").notNull().default("Eye Level"),
    cameraMovement: text("camera_movement").notNull().default("Static"),
    lensReference: text("lens_reference"),
    description: text("description").notNull().default(""),
    characterIdsJson: jsonb("character_ids_json")
      .$type<string[]>()
      .notNull()
      .default([]),
    locationId: uuid("location_id").references(() => locations.id, {
      onDelete: "set null",
    }),
    estimatedDurationSec: integer("estimated_duration_sec"),
    storyboardAssetId: uuid("storyboard_asset_id"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("shot_lists_project_id_idx").on(table.projectId),
    index("shot_lists_scene_id_idx").on(table.sceneId),
  ],
);

export const castingEntries = pgTable(
  "casting_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    actorName: text("actor_name").notNull(),
    isPreferred: boolean("is_preferred").notNull().default(false),
    referenceImageAssetId: uuid("reference_image_asset_id"),
    suitabilityNotes: text("suitability_notes"),
    status: text("status")
      .$type<CastingStatus>()
      .notNull()
      .default("shortlisted"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("casting_entries_project_id_idx").on(table.projectId)],
);

export const productionElements = pgTable(
  "production_elements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sceneId: uuid("scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    category: text("category")
      .$type<ProductionElementCategory>()
      .notNull()
      .default("prop"),
    name: text("name").notNull(),
    notes: text("notes"),
    isAutoExtracted: boolean("is_auto_extracted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("production_elements_project_id_idx").on(table.projectId),
    index("production_elements_scene_id_idx").on(table.sceneId),
  ],
);

export type ShotListItem = typeof shotLists.$inferSelect;
export type CastingEntry = typeof castingEntries.$inferSelect;
export type ProductionElement = typeof productionElements.$inferSelect;
