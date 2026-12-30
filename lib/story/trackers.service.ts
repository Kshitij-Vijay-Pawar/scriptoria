import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  characterArcs,
  characters,
  foreshadowingItems,
  locations,
  plotThreads,
  sceneCharacters,
  sceneLocations,
  scenes,
  scripts,
  secretKnowledge,
  storySecrets,
  worldEntries,
  type WorldEntryCategory,
} from "@/lib/db/schema";
import { getProjectById } from "@/lib/projects/project.service";

export async function getProjectTrackersBundle(
  projectId: string,
  ownerId: string,
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const projectScripts = await db
    .select({ id: scripts.id })
    .from(scripts)
    .where(eq(scripts.projectId, projectId));
  const scriptIds = projectScripts.map((s) => s.id);

  const [
    projectScenes,
    projectCharacters,
    projectLocations,
    secrets,
    threads,
    foreshadowing,
    arcs,
  ] = await Promise.all([
    scriptIds.length > 0
      ? db
          .select()
          .from(scenes)
          .where(inArray(scenes.scriptId, scriptIds))
          .orderBy(asc(scenes.orderIndex))
      : Promise.resolve([]),
    db
      .select()
      .from(characters)
      .where(eq(characters.projectId, projectId))
      .orderBy(asc(characters.name)),
    db
      .select()
      .from(locations)
      .where(eq(locations.projectId, projectId))
      .orderBy(asc(locations.name)),
    db
      .select()
      .from(storySecrets)
      .where(eq(storySecrets.projectId, projectId))
      .orderBy(asc(storySecrets.createdAt)),
    db
      .select()
      .from(plotThreads)
      .where(eq(plotThreads.projectId, projectId))
      .orderBy(asc(plotThreads.createdAt)),
    db
      .select()
      .from(foreshadowingItems)
      .where(eq(foreshadowingItems.projectId, projectId))
      .orderBy(asc(foreshadowingItems.createdAt)),
    db
      .select()
      .from(characterArcs)
      .where(eq(characterArcs.projectId, projectId))
      .orderBy(asc(characterArcs.createdAt)),
  ]);

  const secretIds = secrets.map((s) => s.id);
  const sceneIds = projectScenes.map((s) => s.id);

  const [knowledge, charLinks, locLinks] = await Promise.all([
    secretIds.length > 0
      ? db
          .select()
          .from(secretKnowledge)
          .where(inArray(secretKnowledge.secretId, secretIds))
      : Promise.resolve([]),
    sceneIds.length > 0
      ? db
          .select()
          .from(sceneCharacters)
          .where(inArray(sceneCharacters.sceneId, sceneIds))
      : Promise.resolve([]),
    sceneIds.length > 0
      ? db
          .select()
          .from(sceneLocations)
          .where(inArray(sceneLocations.sceneId, sceneIds))
      : Promise.resolve([]),
  ]);

  // Compute Character Presence & Location Usage Heatmaps
  const characterPresence = projectCharacters.map((c) => {
    const linkedSceneIds = charLinks
      .filter((l) => l.characterId === c.id)
      .map((l) => l.sceneId);
    return {
      characterId: c.id,
      characterName: c.name,
      role: c.role,
      sceneCount: linkedSceneIds.length,
      sceneIds: linkedSceneIds,
    };
  });

  const locationUsage = projectLocations.map((loc) => {
    const linkedSceneIds = locLinks
      .filter((l) => l.locationId === loc.id)
      .map((l) => l.sceneId);
    return {
      locationId: loc.id,
      locationName: loc.name,
      sceneCount: linkedSceneIds.length,
      sceneIds: linkedSceneIds,
    };
  });

  return {
    scenes: projectScenes.map((s) => ({
      id: s.id,
      sceneNumber: s.sceneNumber,
      heading: s.heading,
      orderIndex: s.orderIndex,
    })),
    characters: projectCharacters,
    locations: projectLocations,
    secrets,
    secretKnowledge: knowledge,
    plotThreads: threads,
    foreshadowing,
    characterArcs: arcs,
    heatmaps: {
      characterPresence,
      locationUsage,
    },
  };
}

export async function createStorySecret(
  projectId: string,
  ownerId: string,
  input: {
    title: string;
    description?: string;
    revealSceneId?: string | null;
    status?: "active" | "revealed" | "obsolete";
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(storySecrets)
    .values({
      projectId,
      title: input.title,
      description: input.description ?? "",
      revealSceneId: input.revealSceneId ?? null,
      status: input.status ?? "active",
    })
    .returning();
  return created;
}

export async function upsertSecretKnowledgeState(
  projectId: string,
  ownerId: string,
  input: {
    secretId: string;
    characterId: string;
    state: "knows" | "suspects" | "unaware";
    changedInSceneId?: string | null;
    notes?: string | null;
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [existing] = await db
    .select()
    .from(secretKnowledge)
    .where(
      and(
        eq(secretKnowledge.secretId, input.secretId),
        eq(secretKnowledge.characterId, input.characterId),
      ),
    )
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(secretKnowledge)
      .set({
        state: input.state,
        changedInSceneId: input.changedInSceneId ?? null,
        notes: input.notes ?? null,
      })
      .where(eq(secretKnowledge.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(secretKnowledge)
    .values({
      secretId: input.secretId,
      characterId: input.characterId,
      state: input.state,
      changedInSceneId: input.changedInSceneId ?? null,
      notes: input.notes ?? null,
    })
    .returning();
  return created;
}

export async function createPlotThread(
  projectId: string,
  ownerId: string,
  input: {
    title: string;
    description?: string;
    startSceneId?: string | null;
    resolutionSceneId?: string | null;
    status?: "open" | "active" | "resolved" | "abandoned";
    color?: string;
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(plotThreads)
    .values({
      projectId,
      title: input.title,
      description: input.description ?? "",
      startSceneId: input.startSceneId ?? null,
      resolutionSceneId: input.resolutionSceneId ?? null,
      status: input.status ?? "open",
      color: input.color ?? "#1E3A5F",
    })
    .returning();
  return created;
}

export async function createForeshadowingItem(
  projectId: string,
  ownerId: string,
  input: {
    setupSceneId: string;
    setupNote: string;
    payoffSceneId?: string | null;
    payoffNote?: string | null;
    status?: "planted" | "paid_off" | "orphaned";
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(foreshadowingItems)
    .values({
      projectId,
      setupSceneId: input.setupSceneId,
      setupNote: input.setupNote,
      payoffSceneId: input.payoffSceneId ?? null,
      payoffNote: input.payoffNote ?? null,
      status: input.status ?? (input.payoffSceneId ? "paid_off" : "planted"),
    })
    .returning();
  return created;
}

export async function createCharacterArc(
  projectId: string,
  ownerId: string,
  input: {
    characterId: string;
    startingState?: string;
    turningPointsJson?: Array<{
      id: string;
      sceneId?: string | null;
      label: string;
      description: string;
    }>;
    endingState?: string;
    arcType?: string;
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(characterArcs)
    .values({
      projectId,
      characterId: input.characterId,
      startingState: input.startingState ?? "",
      turningPointsJson: input.turningPointsJson ?? [],
      endingState: input.endingState ?? "",
      arcType: input.arcType ?? "positive_change",
    })
    .returning();
  return created;
}

export async function listWorldEntries(projectId: string, ownerId: string) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  return db
    .select()
    .from(worldEntries)
    .where(eq(worldEntries.projectId, projectId))
    .orderBy(asc(worldEntries.category), asc(worldEntries.title));
}

export async function createWorldEntry(
  projectId: string,
  ownerId: string,
  input: {
    category: WorldEntryCategory;
    title: string;
    summary?: string;
    details?: string;
    linkedSceneIds?: string[];
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(worldEntries)
    .values({
      projectId,
      category: input.category,
      title: input.title,
      summary: input.summary ?? "",
      details: input.details ?? "",
      linkedSceneIds: input.linkedSceneIds ?? [],
    })
    .returning();
  return created;
}

export async function deleteWorldEntry(
  projectId: string,
  ownerId: string,
  entryId: string,
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return false;

  const [deleted] = await db
    .delete(worldEntries)
    .where(
      and(eq(worldEntries.id, entryId), eq(worldEntries.projectId, projectId)),
    )
    .returning({ id: worldEntries.id });
  return Boolean(deleted);
}
