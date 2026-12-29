import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { timelineEvents, type TimelineEvent } from "@/lib/db/schema";
import type {
  CreateTimelineEventInput,
  UpdateTimelineEventInput,
} from "@/lib/validators/story-bible";

export async function listTimelineEvents(
  projectId: string,
): Promise<TimelineEvent[]> {
  return db
    .select()
    .from(timelineEvents)
    .where(eq(timelineEvents.projectId, projectId))
    .orderBy(asc(timelineEvents.orderIndex), asc(timelineEvents.createdAt));
}

export async function createTimelineEvent(
  projectId: string,
  input: CreateTimelineEventInput,
): Promise<TimelineEvent> {
  const existing = await db
    .select({ id: timelineEvents.id })
    .from(timelineEvents)
    .where(eq(timelineEvents.projectId, projectId));

  const [created] = await db
    .insert(timelineEvents)
    .values({
      projectId,
      title: input.title,
      description: input.description || null,
      storyDate: input.storyDate || null,
      orderIndex: input.orderIndex ?? existing.length,
      linkedSceneId: input.linkedSceneId ?? null,
    })
    .returning();

  if (!created) throw new Error("Failed to create timeline event");
  return created;
}

export async function updateTimelineEvent(
  projectId: string,
  eventId: string,
  input: UpdateTimelineEventInput,
): Promise<TimelineEvent | null> {
  const [updated] = await db
    .update(timelineEvents)
    .set(input)
    .where(
      and(
        eq(timelineEvents.id, eventId),
        eq(timelineEvents.projectId, projectId),
      ),
    )
    .returning();

  return updated ?? null;
}

export async function reorderTimelineEvents(
  projectId: string,
  orderedEventIds: string[],
): Promise<TimelineEvent[]> {
  const results: TimelineEvent[] = [];
  for (let i = 0; i < orderedEventIds.length; i += 1) {
    const id = orderedEventIds[i]!;
    const [updated] = await db
      .update(timelineEvents)
      .set({ orderIndex: i })
      .where(
        and(eq(timelineEvents.id, id), eq(timelineEvents.projectId, projectId)),
      )
      .returning();
    if (updated) results.push(updated);
  }
  return results;
}

export async function deleteTimelineEvent(
  projectId: string,
  eventId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(timelineEvents)
    .where(
      and(
        eq(timelineEvents.id, eventId),
        eq(timelineEvents.projectId, projectId),
      ),
    )
    .returning({ id: timelineEvents.id });

  return deleted.length > 0;
}
