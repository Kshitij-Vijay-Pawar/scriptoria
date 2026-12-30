import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { projects } from "./projects";
import { scenes } from "./screenplay";
import { characters } from "./story-bible";

export type SecretStatus = "active" | "revealed" | "obsolete";
export type SecretKnowledgeState = "knows" | "suspects" | "unaware";
export type PlotThreadStatus = "open" | "active" | "resolved" | "abandoned";
export type ForeshadowingStatus = "planted" | "paid_off" | "orphaned";
export type WorldEntryCategory =
  | "village_city"
  | "political_system"
  | "educational_system"
  | "law_enforcement"
  | "family_histories"
  | "historical_events"
  | "cultural_details"
  | "organizations"
  | "fictional_geography";

export interface CharacterArcTurningPoint {
  id: string;
  sceneId?: string | null;
  label: string;
  description: string;
}

export const storySecrets = pgTable(
  "story_secrets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    revealSceneId: uuid("reveal_scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    status: text("status").$type<SecretStatus>().notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("story_secrets_project_id_idx").on(table.projectId)],
);

export const secretKnowledge = pgTable(
  "secret_knowledge",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    secretId: uuid("secret_id")
      .notNull()
      .references(() => storySecrets.id, { onDelete: "cascade" }),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    state: text("state")
      .$type<SecretKnowledgeState>()
      .notNull()
      .default("unaware"),
    changedInSceneId: uuid("changed_in_scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
  },
  (table) => [
    index("secret_knowledge_secret_id_idx").on(table.secretId),
    index("secret_knowledge_character_id_idx").on(table.characterId),
  ],
);

export const plotThreads = pgTable(
  "plot_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    startSceneId: uuid("start_scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    resolutionSceneId: uuid("resolution_scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    status: text("status").$type<PlotThreadStatus>().notNull().default("open"),
    color: text("color").notNull().default("#1E3A5F"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("plot_threads_project_id_idx").on(table.projectId)],
);

export const foreshadowingItems = pgTable(
  "foreshadowing_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    setupSceneId: uuid("setup_scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    setupNote: text("setup_note").notNull(),
    payoffSceneId: uuid("payoff_scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    payoffNote: text("payoff_note"),
    status: text("status")
      .$type<ForeshadowingStatus>()
      .notNull()
      .default("planted"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("foreshadowing_items_project_id_idx").on(table.projectId)],
);

export const characterArcs = pgTable(
  "character_arcs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    startingState: text("starting_state").notNull().default(""),
    turningPointsJson: jsonb("turning_points_json")
      .$type<CharacterArcTurningPoint[]>()
      .notNull()
      .default([]),
    endingState: text("ending_state").notNull().default(""),
    arcType: text("arc_type").notNull().default("positive_change"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("character_arcs_project_id_idx").on(table.projectId)],
);

export const worldEntries = pgTable(
  "world_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    category: text("category")
      .$type<WorldEntryCategory>()
      .notNull()
      .default("cultural_details"),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    details: text("details").notNull().default(""),
    linkedSceneIds: jsonb("linked_scene_ids")
      .$type<string[]>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("world_entries_project_id_idx").on(table.projectId)],
);

export type StorySecret = typeof storySecrets.$inferSelect;
export type SecretKnowledge = typeof secretKnowledge.$inferSelect;
export type PlotThread = typeof plotThreads.$inferSelect;
export type ForeshadowingItem = typeof foreshadowingItems.$inferSelect;
export type CharacterArc = typeof characterArcs.$inferSelect;
export type WorldEntry = typeof worldEntries.$inferSelect;
