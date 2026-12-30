import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  castingEntries,
  characters,
  locations,
  productionElements,
  props,
  scenes,
  scripts,
  shotLists,
  type CastingStatus,
  type ProductionElementCategory,
} from "@/lib/db/schema";
import { getProjectById } from "@/lib/projects/project.service";
import { runAutoProductionBreakdown } from "./breakdown-engine";

export async function getProductionBundle(projectId: string, ownerId: string) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const projectScripts = await db
    .select({ id: scripts.id })
    .from(scripts)
    .where(eq(scripts.projectId, projectId));
  const scriptIds = projectScripts.map((s) => s.id);

  const [
    projectScenes,
    projectChars,
    projectLocs,
    projectProps,
    shots,
    casting,
    elements,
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
    db.select().from(props).where(eq(props.projectId, projectId)),
    db
      .select()
      .from(shotLists)
      .where(eq(shotLists.projectId, projectId))
      .orderBy(asc(shotLists.sortOrder), asc(shotLists.createdAt)),
    db
      .select()
      .from(castingEntries)
      .where(eq(castingEntries.projectId, projectId))
      .orderBy(asc(castingEntries.createdAt)),
    db
      .select()
      .from(productionElements)
      .where(eq(productionElements.projectId, projectId))
      .orderBy(asc(productionElements.createdAt)),
  ]);

  const report = runAutoProductionBreakdown({
    scenes: projectScenes,
    knownPropNames: projectProps.map((p) => p.name),
    knownCharacterNames: projectChars.map((c) => c.name),
  });

  return {
    scenes: projectScenes.map((s) => ({
      id: s.id,
      sceneNumber: s.sceneNumber,
      heading: s.heading,
    })),
    characters: projectChars,
    locations: projectLocs,
    shots,
    casting,
    elements,
    report,
  };
}

export async function createShotItem(
  projectId: string,
  ownerId: string,
  input: {
    sceneId: string;
    shotNumber: string;
    shotSize: string;
    cameraAngle: string;
    cameraMovement: string;
    lensReference?: string | null;
    description: string;
    characterIdsJson?: string[];
    locationId?: string | null;
    estimatedDurationSec?: number | null;
    storyboardAssetId?: string | null;
    sortOrder?: number;
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(shotLists)
    .values({
      projectId,
      sceneId: input.sceneId,
      shotNumber: input.shotNumber,
      shotSize: input.shotSize,
      cameraAngle: input.cameraAngle,
      cameraMovement: input.cameraMovement,
      lensReference: input.lensReference ?? null,
      description: input.description,
      characterIdsJson: input.characterIdsJson ?? [],
      locationId: input.locationId ?? null,
      estimatedDurationSec: input.estimatedDurationSec ?? null,
      storyboardAssetId: input.storyboardAssetId ?? null,
      sortOrder: input.sortOrder ?? 0,
    })
    .returning();
  return created;
}

export async function createCastingRecord(
  projectId: string,
  ownerId: string,
  input: {
    characterId: string;
    actorName: string;
    isPreferred?: boolean;
    referenceImageAssetId?: string | null;
    suitabilityNotes?: string | null;
    status?: CastingStatus;
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(castingEntries)
    .values({
      projectId,
      characterId: input.characterId,
      actorName: input.actorName,
      isPreferred: input.isPreferred ?? false,
      referenceImageAssetId: input.referenceImageAssetId ?? null,
      suitabilityNotes: input.suitabilityNotes ?? null,
      status: input.status ?? "shortlisted",
    })
    .returning();
  return created;
}

export async function createProductionElementRecord(
  projectId: string,
  ownerId: string,
  input: {
    sceneId: string;
    category: ProductionElementCategory;
    name: string;
    notes?: string | null;
    isAutoExtracted?: boolean;
  },
) {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const [created] = await db
    .insert(productionElements)
    .values({
      projectId,
      sceneId: input.sceneId,
      category: input.category,
      name: input.name,
      notes: input.notes ?? null,
      isAutoExtracted: input.isAutoExtracted ?? false,
    })
    .returning();
  return created;
}
