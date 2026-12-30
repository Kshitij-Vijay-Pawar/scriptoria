import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";
import { projects } from "./projects";
import { scenes } from "./screenplay";

export type CollaboratorRole = "commenter" | "editor";
export type ProjectAccessRole = "owner" | CollaboratorRole;
export type InviteStatus = "pending" | "accepted" | "declined";

export const projectCollaborators = pgTable(
  "project_collaborators",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    invitedBy: uuid("invited_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    invitedEmail: text("invited_email").notNull(),
    role: text("role").$type<CollaboratorRole>().notNull().default("commenter"),
    status: text("status").$type<InviteStatus>().notNull().default("pending"),
    inviteToken: text("invite_token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  },
  (table) => [
    index("project_collaborators_project_id_idx").on(table.projectId),
    index("project_collaborators_user_id_idx").on(table.userId),
    index("project_collaborators_email_idx").on(table.invitedEmail),
  ],
);

export const sceneReviewNotes = pgTable(
  "scene_review_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sceneId: uuid("scene_id")
      .notNull()
      .references(() => scenes.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    lineNumber: integer("line_number").notNull(),
    lineExcerpt: text("line_excerpt"),
    content: text("content").notNull(),
    resolved: boolean("resolved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("scene_review_notes_project_id_idx").on(table.projectId),
    index("scene_review_notes_scene_id_idx").on(table.sceneId),
  ],
);

export type ProjectCollaborator = typeof projectCollaborators.$inferSelect;
export type SceneReviewNote = typeof sceneReviewNotes.$inferSelect;
