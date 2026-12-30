import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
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
    viewCount: integer("view_count").notNull().default(0),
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

export const launchEngagements = pgTable(
  "launch_engagements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    launchId: uuid("launch_id")
      .notNull()
      .references(() => scriptLaunches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    engagementType: text("engagement_type")
      .$type<"like" | "bookmark">()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("launch_engagements_launch_id_idx").on(table.launchId),
    index("launch_engagements_user_id_idx").on(table.userId),
  ],
);

export const launchComments = pgTable(
  "launch_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    launchId: uuid("launch_id")
      .notNull()
      .references(() => scriptLaunches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("launch_comments_launch_id_idx").on(table.launchId)],
);

export const userFollows = pgTable(
  "user_follows",
  {
    followerId: uuid("follower_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    followingId: uuid("following_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.followerId, table.followingId] }),
    index("user_follows_following_id_idx").on(table.followingId),
  ],
);

export type ScriptLaunch = typeof scriptLaunches.$inferSelect;
export type FeedPost = typeof feedPosts.$inferSelect;
export type PostEngagement = typeof postEngagements.$inferSelect;
export type LaunchEngagement = typeof launchEngagements.$inferSelect;
export type LaunchComment = typeof launchComments.$inferSelect;
export type UserFollow = typeof userFollows.$inferSelect;
