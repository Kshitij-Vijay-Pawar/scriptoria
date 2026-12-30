import "server-only";
import { and, cosineDistance, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { memoryEntries, type MemoryEntry } from "@/lib/db/schema";
import { generateEmbedding } from "./embedding.service";

export interface MemoryRetrievalParams {
  projectId: string;
  userId: string;
  queryText: string;
  limit?: number;
}

/**
 * Pure filter helper enforcing strict project_id, user_id, and approved-only
 * isolation for memory candidates.
 */
export function filterIsolatedApprovedMemories(
  entries: MemoryEntry[],
  projectId: string,
  userId: string,
): MemoryEntry[] {
  return entries.filter(
    (entry) =>
      entry.projectId === projectId &&
      entry.userId === userId &&
      entry.status === "approved",
  );
}

/**
 * Retrieves relevant approved memories strictly scoped to (projectId, userId).
 * Loads all approved project memories (canonical, decision, character, scene, etc.)
 * and prioritizes pinned/recent facts plus semantic pgvector matches when available.
 * Never returns `suggested`, `rejected`, or cross-project rows.
 */
export async function retrieveRelevantMemories(
  params: MemoryRetrievalParams,
): Promise<MemoryEntry[]> {
  const { projectId, userId, queryText, limit = 40 } = params;

  const approvedRows = await db
    .select()
    .from(memoryEntries)
    .where(
      and(
        eq(memoryEntries.projectId, projectId),
        eq(memoryEntries.userId, userId),
        eq(memoryEntries.status, "approved"),
      ),
    )
    .orderBy(desc(memoryEntries.updatedAt))
    .limit(limit);

  const pinned = approvedRows.filter((row) =>
    row.memoryType === "canonical" || row.memoryType === "decision",
  );
  const otherApproved = approvedRows.filter(
    (row) => row.memoryType !== "canonical" && row.memoryType !== "decision",
  );

  const queryVector = await generateEmbedding(queryText);
  if (!queryVector) {
    return [...pinned, ...otherApproved].slice(0, limit);
  }

  const semanticMatches = await db
    .select()
    .from(memoryEntries)
    .where(
      and(
        eq(memoryEntries.projectId, projectId),
        eq(memoryEntries.userId, userId),
        eq(memoryEntries.status, "approved"),
        isNotNull(memoryEntries.embedding),
      ),
    )
    .orderBy(cosineDistance(memoryEntries.embedding, queryVector))
    .limit(limit);

  const seen = new Set<string>();
  const combined: MemoryEntry[] = [];
  for (const item of [...pinned, ...semanticMatches, ...otherApproved]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    combined.push(item);
    if (combined.length >= limit) break;
  }

  return combined;
}
