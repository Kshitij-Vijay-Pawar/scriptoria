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
import { projects } from "./projects";
import { acts, scenes } from "./screenplay";
import { characterRelationships } from "./story-bible";

export type VisualBoardType =
  | "main"
  | "relationship"
  | "conspiracy"
  | "timeline"
  | "flowchart"
  | "character"
  | "location"
  | "mood"
  | "scene"
  | "prop"
  | "costume"
  | "story_arc";

export type VisualBoardEngine = "tldraw" | "reactflow" | "timeline";

export type ConspiracyVisibility =
  | "audience"
  | "protagonist"
  | "writer_only"
  | "revealed_later";

export const RELATIONSHIP_TYPES = [
  "Family",
  "Marriage",
  "Friendship",
  "Romantic",
  "Political Alliance",
  "Business Partnership",
  "Rivalry",
  "Enemy",
  "Mentor/Student",
  "Secret",
  "Manipulation",
  "Betrayal",
  "Unknown",
] as const;

export type ExtendedRelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export const visualBoards = pgTable(
  "visual_boards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    boardType: text("board_type").$type<VisualBoardType>().notNull().default("main"),
    engine: text("engine").$type<VisualBoardEngine>().notNull().default("tldraw"),
    actId: uuid("act_id").references(() => acts.id, { onDelete: "set null" }),
    canvasStateJson: jsonb("canvas_state_json")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("visual_boards_project_id_idx").on(table.projectId)],
);

export const relationshipEvolutions = pgTable(
  "relationship_evolutions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    relationshipId: uuid("relationship_id")
      .notNull()
      .references(() => characterRelationships.id, { onDelete: "cascade" }),
    actOrSceneRef: text("act_or_scene_ref").notNull(),
    relationshipType: text("relationship_type")
      .$type<ExtendedRelationshipType>()
      .notNull()
      .default("Friendship"),
    emotionalStatus: text("emotional_status").notNull().default("Neutral"),
    isSecret: boolean("is_secret").notNull().default(false),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("relationship_evolutions_rel_id_idx").on(table.relationshipId),
  ],
);

export const conspiracyLinks = pgTable(
  "conspiracy_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    boardId: uuid("board_id")
      .notNull()
      .references(() => visualBoards.id, { onDelete: "cascade" }),
    sourceNodeId: text("source_node_id").notNull(),
    targetNodeId: text("target_node_id").notNull(),
    label: text("label").notNull(),
    note: text("note"),
    visibility: text("visibility")
      .$type<ConspiracyVisibility>()
      .notNull()
      .default("writer_only"),
    revealSceneId: uuid("reveal_scene_id").references(() => scenes.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("conspiracy_links_board_id_idx").on(table.boardId)],
);

export type VisualBoard = typeof visualBoards.$inferSelect;
export type RelationshipEvolution = typeof relationshipEvolutions.$inferSelect;
export type ConspiracyLink = typeof conspiracyLinks.$inferSelect;
