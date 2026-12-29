import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { memoryEntries, type Scene } from "@/lib/db/schema";
import { renderSceneBlocksToPlainText } from "../context/story-context.service";

export interface ContinuityAlert {
  memoryId: string;
  memoryType: string;
  canonicalFact: string;
  message: string;
  severity: "warning" | "info";
}

/**
 * Compares a scene's plain text against approved canonical/character/timeline
 * memories and flags potential contradictions as non-destructive alerts.
 */
export async function runContinuityCheck(
  projectId: string,
  userId: string,
  scene: Scene,
): Promise<ContinuityAlert[]> {
  const approved = await db
    .select()
    .from(memoryEntries)
    .where(
      and(
        eq(memoryEntries.projectId, projectId),
        eq(memoryEntries.userId, userId),
        eq(memoryEntries.status, "approved"),
      ),
    );

  if (approved.length === 0) return [];

  const sceneText = renderSceneBlocksToPlainText(
    scene.screenplayBlocks,
  ).toLowerCase();
  const alerts: ContinuityAlert[] = [];

  for (const fact of approved) {
    const lowerFact = fact.content.toLowerCase();
    // Heuristic continuity checks (e.g., negation/contradiction patterns)
    const deadMatch = lowerFact.match(/(\b[a-z]{3,})\s+(is dead|dies|died)\b/);
    if (deadMatch) {
      const name = deadMatch[1]!;
      if (sceneText.includes(name) && !sceneText.includes("flashback")) {
        alerts.push({
          memoryId: fact.id,
          memoryType: fact.memoryType,
          canonicalFact: fact.content,
          message: `"${name.toUpperCase()}" appears in this scene, which may conflict with canonical fact: "${fact.content}"`,
          severity: "warning",
        });
      }
    }
  }

  return alerts;
}
