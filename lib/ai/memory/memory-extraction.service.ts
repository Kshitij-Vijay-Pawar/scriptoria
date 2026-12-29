import "server-only";
import { db } from "@/lib/db";
import { memoryEntries, type MemoryEntry } from "@/lib/db/schema";
import { generateEmbedding } from "./embedding.service";

export interface SuggestedMemoryCandidate {
  memoryType: MemoryEntry["memoryType"];
  content: string;
  confidence?: number;
  sourceSceneId?: string | null;
  sourceMessageId?: string | null;
}

/**
 * Approval Gate Rule:
 * AI-extracted memories are ALWAYS inserted with `status = 'suggested'`.
 * This service NEVER modifies or overwrites existing `approved` canonical entries.
 */
export async function recordSuggestedMemories(
  projectId: string,
  userId: string,
  candidates: SuggestedMemoryCandidate[],
): Promise<MemoryEntry[]> {
  if (candidates.length === 0) return [];

  const rowsToInsert = await Promise.all(
    candidates.map(async (c) => {
      const embedding = await generateEmbedding(c.content);
      return {
        projectId,
        userId,
        memoryType: c.memoryType,
        content: c.content.trim(),
        status: "suggested" as const,
        sourceSceneId: c.sourceSceneId ?? null,
        sourceMessageId: c.sourceMessageId ?? null,
        confidence: c.confidence ?? 0.75,
        embedding,
      };
    }),
  );

  return db.insert(memoryEntries).values(rowsToInsert).returning();
}
