import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";
import { projects } from "./projects";
import { scripts } from "./screenplay";

export interface PublishedScriptSnapshot {
  title: string;
  subtitle?: string | null;
  writtenBy: string;
  scenes: Array<{
    sceneNumber?: string | null;
    heading: string;
    lines: Array<{ type: string; text: string }>;
  }>;
}

export const scriptLaunches = pgTable(
  "script_launches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    scriptId: uuid("script_id")
      .notNull()
      .references(() => scripts.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    logline: text("logline"),
    genre: text("genre"),
    licenseType: text("license_type")
      .$type<"free_to_film" | "read_only">()
      .notNull()
      .default("read_only"),
    publishedSnapshotJson: jsonb("published_snapshot_json")
      .$type<PublishedScriptSnapshot>()
      .notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("script_launches_owner_id_idx").on(table.ownerId)],
);

export const feedPosts = pgTable(
  "feed_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    launchId: uuid("launch_id").references(() => scriptLaunches.id, {
      onDelete: "set null",
    }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("feed_posts_author_id_idx").on(table.authorId)],
);

export const postEngagements = pgTable(
  "post_engagements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => feedPosts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    engagementType: text("engagement_type")
      .$type<"like" | "repost" | "bookmark" | "reply">()
      .notNull(),
    replyContent: text("reply_content"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("post_engagements_post_id_idx").on(table.postId)],
);

export type ScriptLaunch = typeof scriptLaunches.$inferSelect;
export type FeedPost = typeof feedPosts.$inferSelect;
export type PostEngagement = typeof postEngagements.$inferSelect;
