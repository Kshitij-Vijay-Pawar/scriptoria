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
import { profiles } from "./profiles";
import { projects } from "./projects";
import { scripts } from "./screenplay";

export interface ScriptCommitSnapshot {
  scriptTitle: string;
  scenes: Array<{
    id: string;
    actId: string;
    sequenceId: string;
    orderIndex: number;
    sceneNumber: string | null;
    heading: string;
    synopsis: string | null;
    screenplayBlocks: Record<string, unknown>;
  }>;
}

export interface ScriptCommitStats {
  sceneCount: number;
  wordCount: number;
  scenesModified: number;
}

export const scriptCommits = pgTable(
  "script_commits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    scriptId: uuid("script_id")
      .notNull()
      .references(() => scripts.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    commitNumber: integer("commit_number").notNull(),
    parentCommitId: uuid("parent_commit_id"),
    message: text("message").notNull(),
    description: text("description"),
    snapshotJson: jsonb("snapshot_json")
      .$type<ScriptCommitSnapshot>()
      .notNull(),
    statsJson: jsonb("stats_json").$type<ScriptCommitStats>().notNull(),
    isRestoreCommit: boolean("is_restore_commit").notNull().default(false),
    restoredFromCommitId: uuid("restored_from_commit_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("script_commits_project_id_idx").on(table.projectId),
    index("script_commits_script_id_idx").on(table.scriptId),
  ],
);

export type ScriptCommit = typeof scriptCommits.$inferSelect;
