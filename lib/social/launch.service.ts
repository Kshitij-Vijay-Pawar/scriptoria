import "server-only";
import crypto from "node:crypto";
import { and, desc, eq, ilike, inArray, isNotNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  feedPosts,
  launchComments,
  launchEngagements,
  profiles,
  projects,
  scriptLaunches,
  scripts,
  userFollows,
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
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
}

function extractText(node: TiptapNode): string {
  if (node.type === "entityMention") {
    const label = node.attrs?.label;
    return typeof label === "string" ? label : "";
  }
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
          .filter((b) => b.type !== "note")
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

export interface LaunchSocialStats {
  likesCount: number;
  bookmarksCount: number;
  commentsCount: number;
  viewsCount: number;
  viewerLiked: boolean;
  viewerBookmarked: boolean;
  viewerFollowing: boolean;
}

export interface EnrichedLaunchRow {
  launch: ScriptLaunch;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  authorAvatarUrl: string | null;
  stats: LaunchSocialStats;
}

async function enrichLaunchesWithStats(
  rows: Array<{
    launch: ScriptLaunch;
    authorId: string;
    authorName: string;
    authorHandle: string | null;
    authorAvatarUrl: string | null;
  }>,
  viewerId: string | null,
): Promise<EnrichedLaunchRow[]> {
  if (rows.length === 0) return [];

  const launchIds = rows.map((r) => r.launch.id);
  const authorIds = Array.from(new Set(rows.map((r) => r.authorId)));

  const [engagements, comments, viewerFollowRows] = await Promise.all([
    db
      .select({
        launchId: launchEngagements.launchId,
        userId: launchEngagements.userId,
        engagementType: launchEngagements.engagementType,
      })
      .from(launchEngagements)
      .where(inArray(launchEngagements.launchId, launchIds)),
    db
      .select({
        launchId: launchComments.launchId,
      })
      .from(launchComments)
      .where(inArray(launchComments.launchId, launchIds)),
    viewerId && authorIds.length > 0
      ? db
          .select({ followingId: userFollows.followingId })
          .from(userFollows)
          .where(
            and(
              eq(userFollows.followerId, viewerId),
              inArray(userFollows.followingId, authorIds),
            ),
          )
      : Promise.resolve([]),
  ]);

  const likesByLaunch = new Map<string, number>();
  const bookmarksByLaunch = new Map<string, number>();
  const commentsByLaunch = new Map<string, number>();
  const viewerLikedSet = new Set<string>();
  const viewerBookmarkedSet = new Set<string>();
  const viewerFollowingSet = new Set(viewerFollowRows.map((f) => f.followingId));

  for (const e of engagements) {
    if (e.engagementType === "like") {
      likesByLaunch.set(e.launchId, (likesByLaunch.get(e.launchId) ?? 0) + 1);
      if (viewerId && e.userId === viewerId) viewerLikedSet.add(e.launchId);
    } else if (e.engagementType === "bookmark") {
      bookmarksByLaunch.set(
        e.launchId,
        (bookmarksByLaunch.get(e.launchId) ?? 0) + 1,
      );
      if (viewerId && e.userId === viewerId)
        viewerBookmarkedSet.add(e.launchId);
    }
  }

  for (const c of comments) {
    commentsByLaunch.set(
      c.launchId,
      (commentsByLaunch.get(c.launchId) ?? 0) + 1,
    );
  }

  return rows.map((row) => ({
    ...row,
    stats: {
      likesCount: likesByLaunch.get(row.launch.id) ?? 0,
      bookmarksCount: bookmarksByLaunch.get(row.launch.id) ?? 0,
      commentsCount: commentsByLaunch.get(row.launch.id) ?? 0,
      viewsCount: row.launch.viewCount ?? 0,
      viewerLiked: viewerLikedSet.has(row.launch.id),
      viewerBookmarked: viewerBookmarkedSet.has(row.launch.id),
      viewerFollowing: viewerFollowingSet.has(row.authorId),
    },
  }));
}

export async function getLaunchBySlug(
  slug: string,
  viewerId: string | null = null,
) {
  const rows = await db
    .select({
      launch: scriptLaunches,
      authorId: profiles.id,
      authorName: profiles.displayName,
      authorHandle: profiles.handle,
      authorAvatarUrl: profiles.avatarUrl,
    })
    .from(scriptLaunches)
    .innerJoin(profiles, eq(scriptLaunches.ownerId, profiles.id))
    .where(eq(scriptLaunches.slug, slug))
    .limit(1);

  const first = rows[0];
  if (!first) return null;

  const [enriched] = await enrichLaunchesWithStats([first], viewerId);
  if (!enriched) return null;

  const followerRows = await db
    .select({ followerId: userFollows.followerId })
    .from(userFollows)
    .where(eq(userFollows.followingId, first.authorId));

  return {
    ...enriched,
    authorFollowersCount: followerRows.length,
  };
}

export async function listRecentLaunches(
  limit = 30,
  viewerId: string | null = null,
): Promise<EnrichedLaunchRow[]> {
  const rows = await db
    .select({
      launch: scriptLaunches,
      authorId: profiles.id,
      authorName: profiles.displayName,
      authorHandle: profiles.handle,
      authorAvatarUrl: profiles.avatarUrl,
    })
    .from(scriptLaunches)
    .innerJoin(profiles, eq(scriptLaunches.ownerId, profiles.id))
    .orderBy(desc(scriptLaunches.publishedAt))
    .limit(limit);

  return enrichLaunchesWithStats(rows, viewerId);
}

export async function incrementLaunchView(slug: string): Promise<number | null> {
  const [updated] = await db
    .update(scriptLaunches)
    .set({ viewCount: sql`${scriptLaunches.viewCount} + 1` })
    .where(eq(scriptLaunches.slug, slug))
    .returning({ viewCount: scriptLaunches.viewCount });

  return updated?.viewCount ?? null;
}

export async function toggleLaunchEngagement(
  slug: string,
  userId: string,
  engagementType: "like" | "bookmark",
): Promise<{
  active: boolean;
  likesCount: number;
  bookmarksCount: number;
} | null> {
  const [launch] = await db
    .select({ id: scriptLaunches.id })
    .from(scriptLaunches)
    .where(eq(scriptLaunches.slug, slug))
    .limit(1);

  if (!launch) return null;

  const [existing] = await db
    .select({ id: launchEngagements.id })
    .from(launchEngagements)
    .where(
      and(
        eq(launchEngagements.launchId, launch.id),
        eq(launchEngagements.userId, userId),
        eq(launchEngagements.engagementType, engagementType),
      ),
    )
    .limit(1);

  let active = false;
  if (existing) {
    await db
      .delete(launchEngagements)
      .where(eq(launchEngagements.id, existing.id));
    active = false;
  } else {
    await db.insert(launchEngagements).values({
      launchId: launch.id,
      userId,
      engagementType,
    });
    active = true;
  }

  const all = await db
    .select({ engagementType: launchEngagements.engagementType })
    .from(launchEngagements)
    .where(eq(launchEngagements.launchId, launch.id));

  let likesCount = 0;
  let bookmarksCount = 0;
  for (const row of all) {
    if (row.engagementType === "like") likesCount += 1;
    if (row.engagementType === "bookmark") bookmarksCount += 1;
  }

  return { active, likesCount, bookmarksCount };
}

export interface LaunchCommentRow {
  id: string;
  launchId: string;
  userId: string;
  content: string;
  createdAt: Date;
  authorName: string;
  authorHandle: string | null;
  authorAvatarUrl: string | null;
}

export async function listLaunchComments(
  slug: string,
): Promise<LaunchCommentRow[]> {
  const [launch] = await db
    .select({ id: scriptLaunches.id })
    .from(scriptLaunches)
    .where(eq(scriptLaunches.slug, slug))
    .limit(1);

  if (!launch) return [];

  return db
    .select({
      id: launchComments.id,
      launchId: launchComments.launchId,
      userId: launchComments.userId,
      content: launchComments.content,
      createdAt: launchComments.createdAt,
      authorName: profiles.displayName,
      authorHandle: profiles.handle,
      authorAvatarUrl: profiles.avatarUrl,
    })
    .from(launchComments)
    .innerJoin(profiles, eq(launchComments.userId, profiles.id))
    .where(eq(launchComments.launchId, launch.id))
    .orderBy(desc(launchComments.createdAt));
}

export async function addLaunchComment(
  slug: string,
  userId: string,
  content: string,
): Promise<LaunchCommentRow | null> {
  const [launch] = await db
    .select({ id: scriptLaunches.id })
    .from(scriptLaunches)
    .where(eq(scriptLaunches.slug, slug))
    .limit(1);

  if (!launch) return null;

  const [created] = await db
    .insert(launchComments)
    .values({
      launchId: launch.id,
      userId,
      content: content.trim(),
    })
    .returning();

  if (!created) return null;

  const [author] = await db
    .select({
      displayName: profiles.displayName,
      handle: profiles.handle,
      avatarUrl: profiles.avatarUrl,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);

  return {
    id: created.id,
    launchId: created.launchId,
    userId: created.userId,
    content: created.content,
    createdAt: created.createdAt,
    authorName: author?.displayName ?? "Writer",
    authorHandle: author?.handle ?? null,
    authorAvatarUrl: author?.avatarUrl ?? null,
  };
}

export async function deleteLaunchComment(
  commentId: string,
  userId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(launchComments)
    .where(
      and(eq(launchComments.id, commentId), eq(launchComments.userId, userId)),
    )
    .returning({ id: launchComments.id });
  return deleted.length > 0;
}

export async function toggleFollowWriter(
  handle: string,
  followerId: string,
): Promise<{
  following: boolean;
  followersCount: number;
  followingCount: number;
} | null> {
  const [target] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.handle, handle.toLowerCase()))
    .limit(1);

  if (!target) return null;
  if (target.id === followerId) {
    throw new Error("You cannot follow yourself.");
  }

  const [existing] = await db
    .select({ followerId: userFollows.followerId })
    .from(userFollows)
    .where(
      and(
        eq(userFollows.followerId, followerId),
        eq(userFollows.followingId, target.id),
      ),
    )
    .limit(1);

  let following = false;
  if (existing) {
    await db
      .delete(userFollows)
      .where(
        and(
          eq(userFollows.followerId, followerId),
          eq(userFollows.followingId, target.id),
        ),
      );
    following = false;
  } else {
    await db.insert(userFollows).values({
      followerId,
      followingId: target.id,
    });
    following = true;
  }

  const [followers, followings] = await Promise.all([
    db
      .select({ id: userFollows.followerId })
      .from(userFollows)
      .where(eq(userFollows.followingId, target.id)),
    db
      .select({ id: userFollows.followingId })
      .from(userFollows)
      .where(eq(userFollows.followerId, target.id)),
  ]);

  return {
    following,
    followersCount: followers.length,
    followingCount: followings.length,
  };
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

export async function getPublicWriterProfile(
  handle: string,
  viewerId: string | null = null,
) {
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

  if (!writer) return null;

  const rawLaunches = await db
    .select()
    .from(scriptLaunches)
    .where(eq(scriptLaunches.ownerId, writer.id))
    .orderBy(desc(scriptLaunches.publishedAt));

  if (!writer.isPublic && rawLaunches.length === 0) return null;

  const enrichedLaunches = await enrichLaunchesWithStats(
    rawLaunches.map((launch) => ({
      launch,
      authorId: writer.id,
      authorName: writer.displayName,
      authorHandle: writer.handle,
      authorAvatarUrl: writer.avatarUrl,
    })),
    viewerId,
  );

  const [followers, following] = await Promise.all([
    db
      .select({
        id: profiles.id,
        displayName: profiles.displayName,
        handle: profiles.handle,
        bio: profiles.bio,
        avatarUrl: profiles.avatarUrl,
      })
      .from(userFollows)
      .innerJoin(profiles, eq(userFollows.followerId, profiles.id))
      .where(eq(userFollows.followingId, writer.id)),
    db
      .select({
        id: profiles.id,
        displayName: profiles.displayName,
        handle: profiles.handle,
        bio: profiles.bio,
        avatarUrl: profiles.avatarUrl,
      })
      .from(userFollows)
      .innerJoin(profiles, eq(userFollows.followingId, profiles.id))
      .where(eq(userFollows.followerId, writer.id)),
  ]);

  const totalViews = rawLaunches.reduce((sum, l) => sum + (l.viewCount ?? 0), 0);
  const viewerFollowing = viewerId
    ? followers.some((f) => f.id === viewerId)
    : false;

  const relatedUserIds = Array.from(
    new Set([...followers.map((f) => f.id), ...following.map((f) => f.id)]),
  );
  const viewerFollowedRelated =
    viewerId && relatedUserIds.length > 0
      ? await db
          .select({ followingId: userFollows.followingId })
          .from(userFollows)
          .where(
            and(
              eq(userFollows.followerId, viewerId),
              inArray(userFollows.followingId, relatedUserIds),
            ),
          )
      : [];
  const viewerFollowedSet = new Set(
    viewerFollowedRelated.map((r) => r.followingId),
  );

  return {
    writer,
    launches: enrichedLaunches,
    followersCount: followers.length,
    followingCount: following.length,
    followersList: followers.map((u) => ({
      ...u,
      viewerFollowing: viewerFollowedSet.has(u.id),
    })),
    followingList: following.map((u) => ({
      ...u,
      viewerFollowing: viewerFollowedSet.has(u.id),
    })),
    totalViews,
    viewerFollowing,
    isSelf: viewerId === writer.id,
  };
}

export interface DiscoverWriterRow {
  id: string;
  displayName: string;
  handle: string;
  bio: string | null;
  avatarUrl: string | null;
  followersCount: number;
  scriptsCount: number;
  viewerFollowing: boolean;
}

export async function searchWriters(
  query: string,
  viewerId: string | null = null,
  limit = 12,
): Promise<DiscoverWriterRow[]> {
  const cleaned = query.trim().replace(/^@/, "");
  const whereCond = cleaned
    ? and(
        isNotNull(profiles.handle),
        or(
          ilike(profiles.handle, `%${cleaned}%`),
          ilike(profiles.displayName, `%${cleaned}%`),
        ),
      )
    : isNotNull(profiles.handle);

  const writerRows = await db
    .select({
      id: profiles.id,
      displayName: profiles.displayName,
      handle: profiles.handle,
      bio: profiles.bio,
      avatarUrl: profiles.avatarUrl,
      isPublic: profiles.isPublic,
    })
    .from(profiles)
    .where(whereCond)
    .orderBy(desc(profiles.updatedAt))
    .limit(limit * 2);

  const withHandles = writerRows.filter(
    (w): w is typeof w & { handle: string } => Boolean(w.handle),
  );
  if (withHandles.length === 0) return [];

  const ids = withHandles.map((w) => w.id);
  const [allFollowers, allLaunches] = await Promise.all([
    db
      .select({
        followingId: userFollows.followingId,
        followerId: userFollows.followerId,
      })
      .from(userFollows)
      .where(inArray(userFollows.followingId, ids)),
    db
      .select({ ownerId: scriptLaunches.ownerId })
      .from(scriptLaunches)
      .where(inArray(scriptLaunches.ownerId, ids)),
  ]);

  const followerCountMap = new Map<string, number>();
  const viewerFollowingSet = new Set<string>();
  for (const f of allFollowers) {
    followerCountMap.set(
      f.followingId,
      (followerCountMap.get(f.followingId) ?? 0) + 1,
    );
    if (viewerId && f.followerId === viewerId) {
      viewerFollowingSet.add(f.followingId);
    }
  }

  const scriptCountMap = new Map<string, number>();
  for (const l of allLaunches) {
    scriptCountMap.set(l.ownerId, (scriptCountMap.get(l.ownerId) ?? 0) + 1);
  }

  return withHandles
    .filter((w) => w.isPublic || (scriptCountMap.get(w.id) ?? 0) > 0)
    .slice(0, limit)
    .map((w) => ({
      id: w.id,
      displayName: w.displayName,
      handle: w.handle,
      bio: w.bio,
      avatarUrl: w.avatarUrl,
      followersCount: followerCountMap.get(w.id) ?? 0,
      scriptsCount: scriptCountMap.get(w.id) ?? 0,
      viewerFollowing: viewerFollowingSet.has(w.id),
    }));
}

export type StoryPublishVisibility = "private" | "read_only" | "free_to_film";

export async function getProjectPublishStatus(projectId: string): Promise<{
  visibility: StoryPublishVisibility;
  launch: ScriptLaunch | null;
}> {
  const [existing] = await db
    .select()
    .from(scriptLaunches)
    .where(eq(scriptLaunches.projectId, projectId))
    .orderBy(desc(scriptLaunches.publishedAt))
    .limit(1);

  if (!existing) {
    return { visibility: "private", launch: null };
  }

  return {
    visibility: existing.licenseType,
    launch: existing,
  };
}

export async function setProjectPublishStatus(
  userId: string,
  projectId: string,
  visibility: StoryPublishVisibility,
): Promise<{
  visibility: StoryPublishVisibility;
  launch: ScriptLaunch | null;
}> {
  if (visibility === "private") {
    await db
      .delete(scriptLaunches)
      .where(
        and(
          eq(scriptLaunches.projectId, projectId),
          eq(scriptLaunches.ownerId, userId),
        ),
      );
    return { visibility: "private", launch: null };
  }

  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, userId)))
    .limit(1);

  if (!project) {
    throw new Error("Project not found");
  }

  const [primaryScript] = await db
    .select()
    .from(scripts)
    .where(eq(scripts.projectId, projectId))
    .limit(1);

  if (!primaryScript) {
    throw new Error("Create a script in the editor before publishing this story.");
  }

  const tree = await getScriptTree(primaryScript.id, userId);
  const allScenes = tree.acts.flatMap((a) =>
    a.sequences.flatMap((s) => s.scenes),
  );

  const snapshot: PublishedScriptSnapshot = {
    title: project.title,
    subtitle: tree.subtitle,
    writtenBy: tree.writtenBy || "Anonymous",
    scenes: allScenes.map((scene) => {
      const doc = scene.screenplayBlocks as unknown as TiptapNode;
      const blocks = Array.isArray(doc?.content) ? doc.content : [];
      return {
        sceneNumber: scene.sceneNumber,
        heading: scene.heading,
        lines: blocks
          .filter((b) => b.type !== "note")
          .map((b) => ({
            type: b.type ?? "action",
            text: extractText(b).trim(),
          }))
          .filter((l) => l.text.length > 0),
      };
    }),
  };

  const [existing] = await db
    .select()
    .from(scriptLaunches)
    .where(
      and(
        eq(scriptLaunches.projectId, projectId),
        eq(scriptLaunches.ownerId, userId),
      ),
    )
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(scriptLaunches)
      .set({
        scriptId: primaryScript.id,
        title: project.title,
        logline: project.logline ?? null,
        genre: project.genre ?? null,
        licenseType: visibility,
        publishedSnapshotJson: snapshot,
        publishedAt: new Date(),
      })
      .where(eq(scriptLaunches.id, existing.id))
      .returning();

    return { visibility, launch: updated ?? existing };
  }

  const [created] = await db
    .insert(scriptLaunches)
    .values({
      projectId,
      scriptId: primaryScript.id,
      ownerId: userId,
      slug: buildSlug(project.title),
      title: project.title,
      logline: project.logline ?? null,
      genre: project.genre ?? null,
      licenseType: visibility,
      publishedSnapshotJson: snapshot,
    })
    .returning();

  if (!created) {
    throw new Error("Failed to publish story");
  }

  return { visibility, launch: created };
}
