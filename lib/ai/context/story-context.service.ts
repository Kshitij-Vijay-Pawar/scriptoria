import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  scenes,
  type Character,
  type Location,
  type Scene,
} from "@/lib/db/schema";
import { getSceneLinkedEntities } from "@/lib/story-bible/scene-linking.service";

interface TiptapNode {
  type?: string;
  text?: string;
  content?: TiptapNode[];
}

function extractNodeText(node: TiptapNode): string {
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractNodeText).join("");
}

export function renderSceneBlocksToPlainText(
  screenplayBlocks: Record<string, unknown>,
): string {
  const doc = screenplayBlocks as unknown as TiptapNode;
  const blocks = Array.isArray(doc?.content) ? doc.content : [];
  return blocks
    .map((b) => {
      const text = extractNodeText(b).trim();
      if (!text) return "";
      if (b.type === "sceneHeading" || b.type === "character" || b.type === "transition") {
        return text.toUpperCase();
      }
      return text;
    })
    .filter(Boolean)
    .join("\n");
}

export interface FocusedStoryContext {
  activeScene: {
    id: string;
    heading: string;
    text: string;
  };
  previousScene: { id: string; heading: string; text: string } | null;
  nextScene: { id: string; heading: string; text: string } | null;
  linkedCharacters: Array<
    Pick<Character, "id" | "name" | "role" | "arc" | "voiceNotes" | "bio">
  >;
  linkedLocations: Array<
    Pick<Location, "id" | "name" | "interiorExterior" | "atmosphereNotes">
  >;
  approvedMemories: string[];
}

/**
 * Pure selector that picks only the active scene and its immediate
 * previous & next neighbors from an ordered script scene list.
 */
export function selectAdjacentScenes(
  orderedScenes: Scene[],
  activeSceneId: string,
): {
  active: Scene | null;
  previous: Scene | null;
  next: Scene | null;
} {
  const idx = orderedScenes.findIndex((s) => s.id === activeSceneId);
  if (idx === -1) {
    return { active: null, previous: null, next: null };
  }
  return {
    active: orderedScenes[idx] ?? null,
    previous: idx > 0 ? (orderedScenes[idx - 1] ?? null) : null,
    next: idx < orderedScenes.length - 1 ? (orderedScenes[idx + 1] ?? null) : null,
  };
}

/**
 * Assembles a focused, token-budgeted context window for the Copilot:
 * active scene, immediate previous/next scenes, linked characters & locations.
 */
export async function buildStoryContext(
  scene: Scene,
  approvedMemories: string[] = [],
): Promise<FocusedStoryContext> {
  const [scriptScenes, linked] = await Promise.all([
    db
      .select()
      .from(scenes)
      .where(eq(scenes.scriptId, scene.scriptId))
      .orderBy(asc(scenes.orderIndex)),
    getSceneLinkedEntities(scene.id),
  ]);

  const { previous, next } = selectAdjacentScenes(scriptScenes, scene.id);

  return {
    activeScene: {
      id: scene.id,
      heading: scene.heading,
      text: renderSceneBlocksToPlainText(scene.screenplayBlocks),
    },
    previousScene: previous
      ? {
          id: previous.id,
          heading: previous.heading,
          text: renderSceneBlocksToPlainText(previous.screenplayBlocks),
        }
      : null,
    nextScene: next
      ? {
          id: next.id,
          heading: next.heading,
          text: renderSceneBlocksToPlainText(next.screenplayBlocks),
        }
      : null,
    linkedCharacters: linked.characters.map((c) => ({
      id: c.id,
      name: c.name,
      role: c.role,
      arc: c.arc,
      voiceNotes: c.voiceNotes,
      bio: c.bio,
    })),
    linkedLocations: linked.locations.map((l) => ({
      id: l.id,
      name: l.name,
      interiorExterior: l.interiorExterior,
      atmosphereNotes: l.atmosphereNotes,
    })),
    approvedMemories,
  };
}
