import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";
import { projects } from "./projects";
import { scenes } from "./screenplay";

export interface AiTokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  model?: string;
}

export type AiConversationCategory =
  | "general"
  | "character"
  | "scene"
  | "plot"
  | "dialogue"
  | "research"
  | "ending_twists"
  | "continuity"
  | "visual";

export interface AiContextConfig {
  includeCurrentScene?: boolean;
  selectedCharacterIds?: string[];
  selectedLocationIds?: string[];
  includeStoryBible?: boolean;
  includePreviousConversations?: boolean;
  includeTimeline?: boolean;
  selectedMemoryIds?: string[];
}

export interface AiUsedContextSnapshot {
  sources: string[];
  sceneHeading?: string | null;
  characterNames: string[];
  locationNames: string[];
  memoryCount: number;
  estimatedTokens: number;
}

export interface AiMessageAttachment {
  type: "scene" | "character" | "image";
  id: string;
  label: string;
}

export type AiActionType =
  | "chat"
  | "continue_scene"
  | "polish_dialogue"
  | "beat_sheet"
  | "scene_critique"
  | "continue"
  | "rewrite"
  | "expand"
  | "shorten"
  | "improve"
  | "translate"
  | "alternative"
  | "dialogue"
  | "emotion"
  | "tension"
  | "realism"
  | "cinematic";

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sceneId: uuid("scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("Copilot Session"),
    category: text("category")
      .$type<AiConversationCategory>()
      .notNull()
      .default("general"),
    contextConfigJson: jsonb("context_config_json")
      .$type<AiContextConfig>()
      .notNull()
      .default({}),
    summary: text("summary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("ai_conversations_project_id_idx").on(table.projectId)],
);

export const aiMessages = pgTable(
  "ai_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant" | "system">().notNull(),
    actionType: text("action_type")
      .$type<AiActionType>()
      .notNull()
      .default("chat"),
    content: text("content").notNull(),
    attachmentsJson: jsonb("attachments_json")
      .$type<AiMessageAttachment[]>()
      .notNull()
      .default([]),
    usedContextSnapshotJson: jsonb(
      "used_context_snapshot_json",
    ).$type<AiUsedContextSnapshot | null>(),
    isPinned: boolean("is_pinned").notNull().default(false),
    isBookmarked: boolean("is_bookmarked").notNull().default(false),
    tokenUsage: jsonb("token_usage").$type<AiTokenUsage>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("ai_messages_conversation_id_idx").on(table.conversationId)],
);

export type AiConversation = typeof aiConversations.$inferSelect;
export type AiMessage = typeof aiMessages.$inferSelect;
