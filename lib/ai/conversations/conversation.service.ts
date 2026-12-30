import "server-only";
import { and, asc, desc, eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  aiConversations,
  aiMessages,
  characters,
  locations,
  memoryEntries,
  type AiContextConfig,
  type AiConversationCategory,
  type AiUsedContextSnapshot,
} from "@/lib/db/schema";
import { getProjectById } from "@/lib/projects/project.service";

const CHAT_RETENTION_DAYS = 15;

/**
 * Automatically removes AI chat conversations older than 15 days.
 */
export async function pruneExpiredConversations(projectId?: string) {
  const cutoff = new Date(
    Date.now() - CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );
  const whereCond = projectId
    ? and(
        eq(aiConversations.projectId, projectId),
        lt(aiConversations.updatedAt, cutoff),
      )
    : lt(aiConversations.updatedAt, cutoff);

  await db.delete(aiConversations).where(whereCond);
}

export async function listProjectConversations(
  projectId: string,
  ownerId: string,
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  await pruneExpiredConversations(projectId);

  return db
    .select()
    .from(aiConversations)
    .where(eq(aiConversations.projectId, projectId))
    .orderBy(desc(aiConversations.updatedAt));
}

export async function deleteProjectConversation(
  projectId: string,
  ownerId: string,
  conversationId: string,
): Promise<boolean> {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return false;

  const deleted = await db
    .delete(aiConversations)
    .where(
      and(
        eq(aiConversations.id, conversationId),
        eq(aiConversations.projectId, projectId),
      ),
    )
    .returning({ id: aiConversations.id });

  return deleted.length > 0;
}

export async function createProjectConversation(
  projectId: string,
  ownerId: string,
  input: {
    title: string;
    category: AiConversationCategory;
    sceneId?: string | null;
    contextConfigJson?: AiContextConfig;
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(aiConversations)
    .values({
      projectId,
      userId: ownerId,
      title: input.title,
      category: input.category,
      sceneId: input.sceneId ?? null,
      contextConfigJson: input.contextConfigJson ?? {},
    })
    .returning();
  return created;
}

export async function getConversationMessages(
  projectId: string,
  ownerId: string,
  conversationId: string,
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [conv] = await db
    .select()
    .from(aiConversations)
    .where(
      and(
        eq(aiConversations.id, conversationId),
        eq(aiConversations.projectId, projectId),
      ),
    )
    .limit(1);
  if (!conv) return null;

  const messages = await db
    .select()
    .from(aiMessages)
    .where(eq(aiMessages.conversationId, conversationId))
    .orderBy(asc(aiMessages.createdAt));

  return { conversation: conv, messages };
}

export async function appendConversationExchange(
  projectId: string,
  ownerId: string,
  conversationId: string,
  input: {
    content: string;
    contextConfig?: AiContextConfig;
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [conv] = await db
    .select()
    .from(aiConversations)
    .where(
      and(
        eq(aiConversations.id, conversationId),
        eq(aiConversations.projectId, projectId),
      ),
    )
    .limit(1);
  if (!conv) return null;

  const config = input.contextConfig ?? conv.contextConfigJson ?? {};

  const [projectChars, projectLocs, projectMems] = await Promise.all([
    db.select().from(characters).where(eq(characters.projectId, projectId)),
    db.select().from(locations).where(eq(locations.projectId, projectId)),
    db
      .select()
      .from(memoryEntries)
      .where(
        and(
          eq(memoryEntries.projectId, projectId),
          eq(memoryEntries.status, "approved"),
        ),
      ),
  ]);

  const sources: string[] = [];
  if (config.includeCurrentScene) sources.push("Current Scene");
  if (config.includeStoryBible) sources.push("Story Bible");
  if (config.includeTimeline) sources.push("Story Timeline");
  if (config.includePreviousConversations) sources.push("Previous Conversations");

  const characterNames = config.selectedCharacterIds?.length
    ? projectChars
        .filter((c) => config.selectedCharacterIds?.includes(c.id))
        .map((c) => c.name)
    : projectChars.slice(0, 5).map((c) => c.name);

  const locationNames = config.selectedLocationIds?.length
    ? projectLocs
        .filter((l) => config.selectedLocationIds?.includes(l.id))
        .map((l) => l.name)
    : projectLocs.slice(0, 5).map((l) => l.name);

  if (characterNames.length > 0) sources.push(`Characters (${characterNames.length})`);
  if (locationNames.length > 0) sources.push(`Locations (${locationNames.length})`);
  if (projectMems.length > 0) sources.push(`Approved Memories (${projectMems.length})`);

  const snapshot: AiUsedContextSnapshot = {
    sources,
    characterNames,
    locationNames,
    memoryCount: projectMems.length,
    estimatedTokens: Math.max(
      120,
      Math.round((input.content.length + projectMems.length * 80) / 4),
    ),
  };

  const [userMsg] = await db
    .insert(aiMessages)
    .values({
      conversationId,
      role: "user",
      actionType: "chat",
      content: input.content,
    })
    .returning();

  const assistantReply = [
    `[${conv.category.replaceAll("_", " ").toUpperCase()} STUDIO]`,
    `Based on your selected context (${sources.join(", ") || "Project Context"}), here is a focused take on "${input.content.slice(0, 120)}":`,
    "",
    `1. Anchor the beat in your established characters (${characterNames.join(", ") || "cast"}) and keep canonical memory facts intact.`,
    `2. Escalate the immediate dramatic turn before resolving the scene's central question.`,
    `3. You can pin this suggestion or promote it directly to your Idea Inbox or Decision Memory.`,
  ].join("\n");

  const [assistantMsg] = await db
    .insert(aiMessages)
    .values({
      conversationId,
      role: "assistant",
      actionType: "chat",
      content: assistantReply,
      usedContextSnapshotJson: snapshot,
    })
    .returning();

  await db
    .update(aiConversations)
    .set({
      contextConfigJson: config,
      updatedAt: new Date(),
    })
    .where(eq(aiConversations.id, conversationId));

  return { userMessage: userMsg, assistantMessage: assistantMsg };
}

export async function toggleMessageFlag(
  projectId: string,
  ownerId: string,
  conversationId: string,
  messageId: string,
  patch: { isPinned?: boolean; isBookmarked?: boolean },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [updated] = await db
    .update(aiMessages)
    .set(patch)
    .where(
      and(
        eq(aiMessages.id, messageId),
        eq(aiMessages.conversationId, conversationId),
      ),
    )
    .returning();
  return updated ?? null;
}
