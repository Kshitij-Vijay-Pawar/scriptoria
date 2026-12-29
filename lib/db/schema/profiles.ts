import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  handle: text("handle").unique(),
  bio: text("bio"),
  websiteUrl: text("website_url"),
  isPublic: boolean("is_public").notNull().default(false),
  preferredTheme: text("preferred_theme")
    .$type<"ink-on-paper" | "darkroom">()
    .notNull()
    .default("ink-on-paper"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
