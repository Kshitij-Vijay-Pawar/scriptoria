import "server-only";
import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  feedPosts,
  profiles,
  scriptLaunches,
  type PublishedScriptSnapshot,
  type ScriptLaunch,
} from "@/lib/db/schema";
import { getScriptTree } from "@/lib/screenplay/script.service";
import type {
  CreateFeedPostInput,
  PublishLaunchInput,
} from "@/lib/validators/v2";

interface TiptapNode {
  type?: string;
  text?: string;
  content?: TiptapNode[];
}

function extractText(node: TiptapNode): string {
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractText).join("");
}

function buildSlug(title: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "script";
  return `${base}-${crypto.randomBytes(3).toString("hex")}`;
}

/**
 * Publishes an explicit, frozen read-only snapshot of a script.
 * Private drafts, Story Bible notes, and AI Memory are NEVER exposed.
 */
export async function publishScriptLaunch(
  userId: string,
  input: PublishLaunchInput,
): Promise<ScriptLaunch> {
  const tree = await getScriptTree(input.scriptId, userId);

  const allScenes = tree.acts.flatMap((a) =>
    a.sequences.flatMap((s) => s.scenes),
  );

  const snapshot: PublishedScriptSnapshot = {
    title: input.title,
    subtitle: tree.subtitle,
    writtenBy: tree.writtenBy || "Anonymous",
    scenes: allScenes.map((scene) => {
      const doc = scene.screenplayBlocks as unknown as TiptapNode;
      const blocks = Array.isArray(doc?.content) ? doc.content : [];
      return {
        sceneNumber: scene.sceneNumber,
        heading: scene.heading,
        lines: blocks
          .map((b) => ({
            type: b.type ?? "action",
            text: extractText(b).trim(),
          }))
          .filter((l) => l.text.length > 0),
      };
    }),
  };

  const [created] = await db
    .insert(scriptLaunches)
    .values({
      projectId: input.projectId,
      scriptId: input.scriptId,
      ownerId: userId,
      slug: buildSlug(input.title),
      title: input.title,
      logline: input.logline || null,
      genre: input.genre || null,
      licenseType: input.licenseType,
      publishedSnapshotJson: snapshot,
    })
    .returning();

  if (!created) throw new Error("Failed to publish script launch");
  return created;
}

export async function getLaunchBySlug(slug: string) {
  const rows = await db
    .select({
      launch: scriptLaunches,
      authorName: profiles.displayName,
      authorHandle: profiles.handle,
    })
    .from(scriptLaunches)
    .innerJoin(profiles, eq(scriptLaunches.ownerId, profiles.id))
    .where(eq(scriptLaunches.slug, slug))
    .limit(1);

  return rows[0] ?? null;
}

export async function listRecentLaunches(limit = 20) {
  return db
    .select({
      launch: scriptLaunches,
      authorName: profiles.displayName,
      authorHandle: profiles.handle,
    })
    .from(scriptLaunches)
    .innerJoin(profiles, eq(scriptLaunches.ownerId, profiles.id))
    .orderBy(desc(scriptLaunches.publishedAt))
    .limit(limit);
}

export async function listFeedPosts(limit = 30) {
  return db
    .select({
      post: feedPosts,
      authorName: profiles.displayName,
      authorHandle: profiles.handle,
    })
    .from(feedPosts)
    .innerJoin(profiles, eq(feedPosts.authorId, profiles.id))
    .orderBy(desc(feedPosts.createdAt))
    .limit(limit);
}

export async function createFeedPost(
  authorId: string,
  input: CreateFeedPostInput,
) {
  const [created] = await db
    .insert(feedPosts)
    .values({
      authorId,
      content: input.content,
      launchId: input.launchId ?? null,
    })
    .returning();

  if (!created) throw new Error("Failed to create feed post");
  return created;
}

export async function getPublicWriterProfile(handle: string) {
  const [writer] = await db
    .select({
      id: profiles.id,
      displayName: profiles.displayName,
      handle: profiles.handle,
      bio: profiles.bio,
      websiteUrl: profiles.websiteUrl,
      avatarUrl: profiles.avatarUrl,
      isPublic: profiles.isPublic,
    })
    .from(profiles)
    .where(eq(profiles.handle, handle.toLowerCase()))
    .limit(1);

  if (!writer || !writer.isPublic) return null;

  const launches = await db
    .select()
    .from(scriptLaunches)
    .where(eq(scriptLaunches.ownerId, writer.id))
    .orderBy(desc(scriptLaunches.publishedAt));

  return { writer, launches };
}
