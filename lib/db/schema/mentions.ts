import {
  boolean,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";
import { projects } from "./projects";
import { scenes } from "./screenplay";
import { props } from "./story-bible";

export type MentionEntityType =
  | "character"
  | "location"
  | "prop"
  | "event"
  | "scene";

export const entityAliases = pgTable(
  "entity_aliases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    entityType: text("entity_type")
      .$type<"character" | "location" | "prop" | "event">()
      .notNull(),
    entityId: uuid("entity_id").notNull(),
    alias: text("alias").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("entity_aliases_project_id_idx").on(table.projectId),
    index("entity_aliases_entity_idx").on(table.entityType, table.entityId),
  ],
);

export const sceneMentions = pgTable(
  "scene_mentions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sceneId: uuid("scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    entityType: text("entity_type").$type<MentionEntityType>().notNull(),
    entityId: uuid("entity_id").notNull(),
    blockId: text("block_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("scene_mentions_project_id_idx").on(table.projectId),
    index("scene_mentions_scene_id_idx").on(table.sceneId),
    index("scene_mentions_entity_idx").on(table.entityType, table.entityId),
  ],
);

export const sceneProps = pgTable(
  "scene_props",
  {
    sceneId: uuid("scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    propId: uuid("prop_id")
      .notNull()
      .references(() => props.id, { onDelete: "cascade" }),
    isAutoDetected: boolean("is_auto_detected").notNull().default(true),
  },
  (table) => [primaryKey({ columns: [table.sceneId, table.propId] })],
);

export const ideaInbox = pgTable(
  "idea_inbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    content: text("content").notNull().default(""),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    status: text("status")
      .$type<"inbox" | "promoted" | "archived">()
      .notNull()
      .default("inbox"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idea_inbox_project_id_idx").on(table.projectId),
    index("idea_inbox_user_id_idx").on(table.userId),
  ],
);

export type EntityAlias = typeof entityAliases.$inferSelect;
export type SceneMention = typeof sceneMentions.$inferSelect;
export type SceneProp = typeof sceneProps.$inferSelect;
export type IdeaInboxItem = typeof ideaInbox.$inferSelect;
