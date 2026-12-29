import {
  index,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { aiMessages } from "./ai";
import { profiles } from "./profiles";
import { projects } from "./projects";
import { scenes } from "./screenplay";

export const memoryEntries = pgTable(
  "memory_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    memoryType: text("memory_type")
      .$type<
        | "canonical"
        | "character"
        | "scene"
        | "conversation"
        | "decision"
        | "semantic"
      >()
      .notNull()
      .default("canonical"),
    content: text("content").notNull(),
    status: text("status")
      .$type<"suggested" | "approved" | "rejected" | "superseded">()
      .notNull()
      .default("suggested"),
    sourceMessageId: uuid("source_message_id").references(() => aiMessages.id, {
      onDelete: "set null",
    }),
    sourceSceneId: uuid("source_scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    confidence: real("confidence"),
    embedding: vector("embedding", { dimensions: 768 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("memory_entries_project_id_idx").on(table.projectId),
    index("memory_entries_user_id_idx").on(table.userId),
    index("memory_entries_status_idx").on(table.status),
  ],
);

export type MemoryEntry = typeof memoryEntries.$inferSelect;
export type NewMemoryEntry = typeof memoryEntries.$inferInsert;
