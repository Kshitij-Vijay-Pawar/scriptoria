import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { projects } from "./projects";

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    entityType: text("entity_type")
      .$type<"character" | "scene" | "location" | "moodboard" | "storyboard">()
      .notNull()
      .default("moodboard"),
    entityId: uuid("entity_id"),
    category: text("category").notNull().default("concept_art"),
    prompt: text("prompt"),
    aiModel: text("ai_model"),
    generationStatus: text("generation_status")
      .$type<"queued" | "generating" | "ready" | "failed">()
      .notNull()
      .default("ready"),
    referenceAssetIds: jsonb("reference_asset_ids")
      .$type<string[]>()
      .notNull()
      .default([]),
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size"),
    width: integer("width"),
    height: integer("height"),
    version: integer("version").notNull().default(1),
    approvalStatus: text("approval_status")
      .$type<"draft" | "approved" | "archived">()
      .notNull()
      .default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("assets_project_id_idx").on(table.projectId)],
);

export type Asset = typeof assets.$inferSelect;
