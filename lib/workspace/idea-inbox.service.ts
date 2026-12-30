import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ideaInbox, projects, type IdeaInboxItem } from "@/lib/db/schema";

async function assertProjectOwner(projectId: string, ownerId: string) {
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, ownerId)))
    .limit(1);
  if (!project) {
    throw new Error("Project not found");
  }
}

export async function listIdeas(
  projectId: string,
  ownerId: string,
): Promise<IdeaInboxItem[]> {
  await assertProjectOwner(projectId, ownerId);

  return db
    .select()
    .from(ideaInbox)
    .where(
      and(eq(ideaInbox.projectId, projectId), eq(ideaInbox.userId, ownerId)),
    )
    .orderBy(desc(ideaInbox.createdAt));
}

export async function createIdea(
  projectId: string,
  ownerId: string,
  input: { title: string; content?: string; tags?: string[] },
): Promise<IdeaInboxItem> {
  await assertProjectOwner(projectId, ownerId);

  const [created] = await db
    .insert(ideaInbox)
    .values({
      projectId,
      userId: ownerId,
      title: input.title.trim(),
      content: input.content ?? "",
      tags: input.tags ?? [],
      status: "inbox",
    })
    .returning();

  return created!;
}

export async function updateIdea(
  projectId: string,
  ideaId: string,
  ownerId: string,
  input: Partial<{
    title: string;
    content: string;
    tags: string[];
    status: "inbox" | "promoted" | "archived";
  }>,
): Promise<IdeaInboxItem | null> {
  await assertProjectOwner(projectId, ownerId);

  const [updated] = await db
    .update(ideaInbox)
    .set({
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    })
    .where(
      and(
        eq(ideaInbox.id, ideaId),
        eq(ideaInbox.projectId, projectId),
        eq(ideaInbox.userId, ownerId),
      ),
    )
    .returning();

  return updated ?? null;
}

export async function deleteIdea(
  projectId: string,
  ideaId: string,
  ownerId: string,
): Promise<boolean> {
  await assertProjectOwner(projectId, ownerId);

  const deleted = await db
    .delete(ideaInbox)
    .where(
      and(
        eq(ideaInbox.id, ideaId),
        eq(ideaInbox.projectId, projectId),
        eq(ideaInbox.userId, ownerId),
      ),
    )
    .returning({ id: ideaInbox.id });

  return deleted.length > 0;
}
