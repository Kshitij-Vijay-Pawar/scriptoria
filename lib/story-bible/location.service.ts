import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  locations,
  props,
  sceneLocations,
  scenes,
  type Location,
  type PropItem,
  type Scene,
} from "@/lib/db/schema";
import type {
  CreateLocationInput,
  CreatePropInput,
  UpdateLocationInput,
  UpdatePropInput,
} from "@/lib/validators/story-bible";

export interface LocationWithScenes extends Location {
  linkedScenes: Pick<Scene, "id" | "heading" | "sceneNumber">[];
}

export async function listLocations(
  projectId: string,
): Promise<LocationWithScenes[]> {
  const [locs, links] = await Promise.all([
    db
      .select()
      .from(locations)
      .where(eq(locations.projectId, projectId))
      .orderBy(asc(locations.name)),
    db
      .select({
        locationId: sceneLocations.locationId,
        sceneId: scenes.id,
        heading: scenes.heading,
        sceneNumber: scenes.sceneNumber,
      })
      .from(sceneLocations)
      .innerJoin(scenes, eq(sceneLocations.sceneId, scenes.id))
      .innerJoin(locations, eq(sceneLocations.locationId, locations.id))
      .where(eq(locations.projectId, projectId)),
  ]);

  const map = new Map<string, Pick<Scene, "id" | "heading" | "sceneNumber">[]>();
  for (const row of links) {
    const arr = map.get(row.locationId) ?? [];
    arr.push({
      id: row.sceneId,
      heading: row.heading,
      sceneNumber: row.sceneNumber,
    });
    map.set(row.locationId, arr);
  }

  return locs.map((loc) => ({
    ...loc,
    linkedScenes: map.get(loc.id) ?? [],
  }));
}

export async function createLocation(
  projectId: string,
  input: CreateLocationInput,
): Promise<Location> {
  const [created] = await db
    .insert(locations)
    .values({
      projectId,
      name: input.name,
      interiorExterior: input.interiorExterior,
      timeOfDayDefault: input.timeOfDayDefault || null,
      description: input.description || null,
      atmosphereNotes: input.atmosphereNotes || null,
    })
    .returning();

  if (!created) throw new Error("Failed to create location");
  return created;
}

export async function updateLocation(
  projectId: string,
  locationId: string,
  input: UpdateLocationInput,
): Promise<Location | null> {
  const [updated] = await db
    .update(locations)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(
      and(eq(locations.id, locationId), eq(locations.projectId, projectId)),
    )
    .returning();

  return updated ?? null;
}

export async function deleteLocation(
  projectId: string,
  locationId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(locations)
    .where(
      and(eq(locations.id, locationId), eq(locations.projectId, projectId)),
    )
    .returning({ id: locations.id });

  return deleted.length > 0;
}

export async function listProps(projectId: string): Promise<PropItem[]> {
  return db
    .select()
    .from(props)
    .where(eq(props.projectId, projectId))
    .orderBy(asc(props.name));
}

export async function createProp(
  projectId: string,
  input: CreatePropInput,
): Promise<PropItem> {
  const [created] = await db
    .insert(props)
    .values({
      projectId,
      name: input.name,
      description: input.description || null,
      significance: input.significance || null,
      ownerCharacterId: input.ownerCharacterId ?? null,
    })
    .returning();

  if (!created) throw new Error("Failed to create prop");
  return created;
}

export async function updateProp(
  projectId: string,
  propId: string,
  input: UpdatePropInput,
): Promise<PropItem | null> {
  const [updated] = await db
    .update(props)
    .set(input)
    .where(and(eq(props.id, propId), eq(props.projectId, projectId)))
    .returning();

  return updated ?? null;
}

export async function deleteProp(
  projectId: string,
  propId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(props)
    .where(and(eq(props.id, propId), eq(props.projectId, projectId)))
    .returning({ id: props.id });

  return deleted.length > 0;
}
