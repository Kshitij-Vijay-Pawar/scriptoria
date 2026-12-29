import "server-only";
import { and, cosineDistance, desc, eq, inArray, isNotNull } from "drizzle-orm";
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
 * Combines pinned `canonical` / `decision` facts with Top-K `pgvector` cosine
 * similarity matches. Never returns `suggested`, `rejected`, or cross-project rows.
 */
export async function retrieveRelevantMemories(
  params: MemoryRetrievalParams,
): Promise<MemoryEntry[]> {
  const { projectId, userId, queryText, limit = 12 } = params;

  const pinned = await db
    .select()
    .from(memoryEntries)
    .where(
      and(
        eq(memoryEntries.projectId, projectId),
        eq(memoryEntries.userId, userId),
        eq(memoryEntries.status, "approved"),
        inArray(memoryEntries.memoryType, ["canonical", "decision"]),
      ),
    )
    .orderBy(desc(memoryEntries.updatedAt))
    .limit(limit);

  const queryVector = await generateEmbedding(queryText);
  if (!queryVector) {
    return pinned.slice(0, limit);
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
  for (const item of [...pinned, ...semanticMatches]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    combined.push(item);
    if (combined.length >= limit) break;
  }

  return combined;
}
