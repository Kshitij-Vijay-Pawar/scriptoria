import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  acts,
  characters,
  locations,
  scenes,
  sequences,
  timelineEvents,
  visualBoards,
  type Character,
  type Location,
  type Scene,
  type TimelineEvent,
  type VisualBoard,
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

export interface FullScriptActOutline {
  id: string;
  title: string;
  sequences: Array<{
    id: string;
    title: string;
    scenes: Array<{
      id: string;
      heading: string;
      text: string;
    }>;
  }>;
}

export interface ApprovedMemoryRecord {
  id: string;
  memoryType: string;
  content: string;
}

export interface FocusedStoryContext {
  activeScene: {
    id: string;
    heading: string;
    text: string;
  };
  previousScene: { id: string; heading: string; text: string } | null;
  nextScene: { id: string; heading: string; text: string } | null;
  fullScript?: {
    scriptId: string;
    acts: FullScriptActOutline[];
  };
  linkedCharacters: Array<
    Pick<Character, "id" | "name" | "role" | "arc" | "voiceNotes" | "bio">
  >;
  linkedLocations: Array<
    Pick<Location, "id" | "name" | "interiorExterior" | "atmosphereNotes">
  >;
  projectCharacters?: Array<
    Pick<
      Character,
      | "id"
      | "name"
      | "role"
      | "age"
      | "logline"
      | "bio"
      | "arc"
      | "voiceNotes"
      | "motivation"
      | "goals"
      | "fears"
      | "secrets"
    >
  >;
  projectLocations?: Array<
    Pick<
      Location,
      | "id"
      | "name"
      | "interiorExterior"
      | "timeOfDayDefault"
      | "description"
      | "atmosphereNotes"
    >
  >;
  projectTimelineEvents?: Array<
    Pick<
      TimelineEvent,
      "id" | "title" | "description" | "storyDate" | "orderIndex" | "linkedSceneId"
    >
  >;
  projectBoards?: Array<
    Pick<VisualBoard, "id" | "title" | "boardType" | "engine"> & {
      itemCount: number;
    }
  >;
  approvedMemories: string[];
  approvedMemoryRecords?: ApprovedMemoryRecord[];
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
  approvedMemoryRecords?: ApprovedMemoryRecord[],
  projectId?: string,
): Promise<FocusedStoryContext> {
  const [
    scriptActs,
    scriptScenes,
    linked,
    allCharacters,
    allLocations,
    allTimelineEvents,
    allBoards,
  ] = await Promise.all([
    db
      .select()
      .from(acts)
      .where(eq(acts.scriptId, scene.scriptId))
      .orderBy(asc(acts.orderIndex)),
    db
      .select()
      .from(scenes)
      .where(eq(scenes.scriptId, scene.scriptId))
      .orderBy(asc(scenes.orderIndex)),
    getSceneLinkedEntities(scene.id),
    projectId
      ? db
          .select()
          .from(characters)
          .where(eq(characters.projectId, projectId))
          .orderBy(asc(characters.createdAt))
      : Promise.resolve([]),
    projectId
      ? db
          .select()
          .from(locations)
          .where(eq(locations.projectId, projectId))
          .orderBy(asc(locations.createdAt))
      : Promise.resolve([]),
    projectId
      ? db
          .select()
          .from(timelineEvents)
          .where(eq(timelineEvents.projectId, projectId))
          .orderBy(asc(timelineEvents.orderIndex), asc(timelineEvents.createdAt))
      : Promise.resolve([]),
    projectId
      ? db
          .select()
          .from(visualBoards)
          .where(eq(visualBoards.projectId, projectId))
          .orderBy(asc(visualBoards.createdAt))
      : Promise.resolve([]),
  ]);

  const actIds = scriptActs.map((a) => a.id);
  const scriptSequences =
    actIds.length > 0
      ? await db
          .select()
          .from(sequences)
          .orderBy(asc(sequences.orderIndex))
      : [];

  const actIdSet = new Set(actIds);
  const filteredSequences = scriptSequences.filter((s) => actIdSet.has(s.actId));

  const fullScriptActs: FullScriptActOutline[] = scriptActs.map((act) => {
    const actSeqs = filteredSequences.filter((sq) => sq.actId === act.id);
    return {
      id: act.id,
      title: act.title,
      sequences: actSeqs.map((sq) => ({
        id: sq.id,
        title: sq.title,
        scenes: scriptScenes
          .filter((sc) => sc.sequenceId === sq.id)
          .map((sc) => ({
            id: sc.id,
            heading: sc.heading,
            text: renderSceneBlocksToPlainText(sc.screenplayBlocks),
          })),
      })),
    };
  });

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
    fullScript: {
      scriptId: scene.scriptId,
      acts: fullScriptActs,
    },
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
    projectCharacters: allCharacters.map((c) => ({
      id: c.id,
      name: c.name,
      role: c.role,
      age: c.age,
      logline: c.logline,
      bio: c.bio,
      arc: c.arc,
      voiceNotes: c.voiceNotes,
      motivation: c.motivation,
      goals: c.goals,
      fears: c.fears,
      secrets: c.secrets,
    })),
    projectLocations: allLocations.map((l) => ({
      id: l.id,
      name: l.name,
      interiorExterior: l.interiorExterior,
      timeOfDayDefault: l.timeOfDayDefault,
      description: l.description,
      atmosphereNotes: l.atmosphereNotes,
    })),
    projectTimelineEvents: allTimelineEvents.map((e) => ({
      id: e.id,
      title: e.title,
      description: e.description,
      storyDate: e.storyDate,
      orderIndex: e.orderIndex,
      linkedSceneId: e.linkedSceneId,
    })),
    projectBoards: allBoards.map((b) => {
      const state = b.canvasStateJson as Record<string, unknown> | null;
      const itemCount = Array.isArray(state?.elements)
        ? state.elements.length
        : Array.isArray(state?.nodes)
          ? state.nodes.length
          : 0;
      return {
        id: b.id,
        title: b.title,
        boardType: b.boardType,
        engine: b.engine,
        itemCount,
      };
    }),
    approvedMemories,
    approvedMemoryRecords,
  };
}
