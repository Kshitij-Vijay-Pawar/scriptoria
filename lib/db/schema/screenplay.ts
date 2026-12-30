import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";
import { projects } from "./projects";

export type ScreenplayBlockJson = Record<string, unknown>;

export const scripts = pgTable(
  "scripts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    subtitle: text("subtitle"),
    writtenBy: text("written_by").notNull().default(""),
    contactInfo: text("contact_info"),
    draftNumber: integer("draft_number").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("scripts_project_id_idx").on(table.projectId)],
);

export const acts = pgTable(
  "acts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scriptId: uuid("script_id")
      .notNull()
      .references(() => scripts.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("acts_script_id_idx").on(table.scriptId)],
);

export const sequences = pgTable(
  "sequences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actId: uuid("act_id")
      .notNull()
      .references(() => acts.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("sequences_act_id_idx").on(table.actId)],
);

export const scenes = pgTable(
  "scenes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scriptId: uuid("script_id")
      .notNull()
      .references(() => scripts.id, { onDelete: "cascade" }),
    actId: uuid("act_id")
      .notNull()
      .references(() => acts.id, { onDelete: "cascade" }),
    sequenceId: uuid("sequence_id")
      .notNull()
      .references(() => sequences.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull().default(0),
    sceneNumber: text("scene_number"),
    heading: text("heading").notNull().default("INT. UNTITLED - DAY"),
    customTitle: text("custom_title"),
    timeOfDay: text("time_of_day"),
    synopsis: text("synopsis"),
    objective: text("objective"),
    conflict: text("conflict"),
    emotionalTone: text("emotional_tone"),
    storyPurpose: text("story_purpose"),
    importance: text("importance")
      .$type<"critical" | "supporting" | "optional">()
      .notNull()
      .default("supporting"),
    estimatedDurationSec: integer("estimated_duration_sec"),
    status: text("status")
      .$type<"draft" | "review" | "final">()
      .notNull()
      .default("draft"),
    sceneNotes: text("scene_notes"),
    soundMusicNotes: text("sound_music_notes"),
    attachmentsJson: jsonb("attachments_json")
      .$type<Array<{ id: string; label: string; url: string }>>()
      .notNull()
      .default([]),
    screenplayBlocks: jsonb("screenplay_blocks")
      .$type<ScreenplayBlockJson>()
      .notNull(),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("scenes_script_id_idx").on(table.scriptId),
    index("scenes_sequence_id_idx").on(table.sequenceId),
  ],
);

export const sceneVersions = pgTable(
  "scene_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sceneId: uuid("scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    heading: text("heading").notNull(),
    screenplayBlocks: jsonb("screenplay_blocks")
      .$type<ScreenplayBlockJson>()
      .notNull(),
    reason: text("reason")
      .$type<"manual" | "autosave_checkpoint" | "pre_ai_replace" | "restore">()
      .notNull()
      .default("manual"),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("scene_versions_scene_id_idx").on(table.sceneId)],
);

export const sceneDependencies = pgTable(
  "scene_dependencies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sourceSceneId: uuid("source_scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    targetSceneId: uuid("target_scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    dependencyType: text("dependency_type")
      .$type<"setup_payoff" | "chronological" | "character_state">()
      .notNull()
      .default("setup_payoff"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("scene_dependencies_project_id_idx").on(table.projectId)],
);

export type Script = typeof scripts.$inferSelect;
export type Act = typeof acts.$inferSelect;
export type Sequence = typeof sequences.$inferSelect;
export type Scene = typeof scenes.$inferSelect;
export type SceneVersion = typeof sceneVersions.$inferSelect;
export type SceneDependency = typeof sceneDependencies.$inferSelect;
