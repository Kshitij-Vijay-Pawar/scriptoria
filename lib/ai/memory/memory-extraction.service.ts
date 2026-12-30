import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { memoryEntries, type MemoryEntry } from "@/lib/db/schema";
import type {
  CopilotMemoryOperation,
  MemoryApplySummary,
} from "../copilot-actions";
import { generateEmbedding } from "./embedding.service";

export interface SuggestedMemoryCandidate {
  memoryType: MemoryEntry["memoryType"];
  content: string;
  confidence?: number;
  sourceSceneId?: string | null;
  sourceMessageId?: string | null;
}

const VALID_MEMORY_TYPES = new Set<MemoryEntry["memoryType"]>([
  "canonical",
  "character",
  "scene",
  "conversation",
  "decision",
  "semantic",
]);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeMemoryType(
  raw?: string,
): MemoryEntry["memoryType"] {
  if (raw && VALID_MEMORY_TYPES.has(raw as MemoryEntry["memoryType"])) {
    return raw as MemoryEntry["memoryType"];
  }
  return "canonical";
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

/**
 * Applies autonomous Copilot memory mutations (add / update / delete) scoped
 * strictly to (projectId, userId) when the project goal or canonical story
 * facts change during a Copilot run.
 */
export async function applyCopilotMemoryUpdates(params: {
  projectId: string;
  userId: string;
  operations: CopilotMemoryOperation[];
  sourceSceneId?: string | null;
}): Promise<MemoryApplySummary> {
  const { projectId, userId, operations, sourceSceneId = null } = params;
  const summary: MemoryApplySummary = {
    added: 0,
    updated: 0,
    deleted: 0,
    items: [],
  };

  if (operations.length === 0) return summary;

  for (const op of operations.slice(0, 12)) {
    if (op.op === "add") {
      const content = op.content?.trim();
      if (!content || content.length < 3) continue;

      const memoryType = normalizeMemoryType(op.memoryType);
      const embedding = await generateEmbedding(content);

      const [inserted] = await db
        .insert(memoryEntries)
        .values({
          projectId,
          userId,
          memoryType,
          content,
          status: "approved",
          sourceSceneId,
          confidence: 1.0,
          embedding,
        })
        .returning();

      if (inserted) {
        summary.added += 1;
        summary.items.push({
          op: "add",
          memoryId: inserted.id,
          memoryType: inserted.memoryType,
          content: inserted.content,
          reason: op.reason,
        });
      }
    } else if (op.op === "update") {
      const content = op.content?.trim();
      if (!content || content.length < 3) continue;
      if (!op.memoryId || !UUID_RE.test(op.memoryId)) continue;

      const embedding = await generateEmbedding(content);
      const [updated] = await db
        .update(memoryEntries)
        .set({
          content,
          ...(op.memoryType ? { memoryType: normalizeMemoryType(op.memoryType) } : {}),
          status: "approved",
          embedding,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(memoryEntries.id, op.memoryId),
            eq(memoryEntries.projectId, projectId),
            eq(memoryEntries.userId, userId),
          ),
        )
        .returning();

      if (updated) {
        summary.updated += 1;
        summary.items.push({
          op: "update",
          memoryId: updated.id,
          memoryType: updated.memoryType,
          content: updated.content,
          reason: op.reason,
        });
      }
    } else if (op.op === "delete") {
      if (!op.memoryId || !UUID_RE.test(op.memoryId)) continue;

      const [deleted] = await db
        .delete(memoryEntries)
        .where(
          and(
            eq(memoryEntries.id, op.memoryId),
            eq(memoryEntries.projectId, projectId),
            eq(memoryEntries.userId, userId),
          ),
        )
        .returning();

      if (deleted) {
        summary.deleted += 1;
        summary.items.push({
          op: "delete",
          memoryId: deleted.id,
          memoryType: deleted.memoryType,
          content: deleted.content,
          reason: op.reason,
        });
      }
    }
  }

  return summary;
}
