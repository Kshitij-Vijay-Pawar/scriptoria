import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  characters,
  sceneCharacters,
  scenes,
  type Character,
  type Scene,
} from "@/lib/db/schema";
import type {
  CreateCharacterInput,
  UpdateCharacterInput,
} from "@/lib/validators/story-bible";

export interface CharacterWithScenes extends Character {
  linkedScenes: Pick<Scene, "id" | "heading" | "sceneNumber">[];
}

export async function listCharacters(
  projectId: string,
): Promise<CharacterWithScenes[]> {
  const [chars, links] = await Promise.all([
    db
      .select()
      .from(characters)
      .where(eq(characters.projectId, projectId))
      .orderBy(asc(characters.name)),
    db
      .select({
        characterId: sceneCharacters.characterId,
        sceneId: scenes.id,
        heading: scenes.heading,
        sceneNumber: scenes.sceneNumber,
      })
      .from(sceneCharacters)
      .innerJoin(scenes, eq(sceneCharacters.sceneId, scenes.id))
      .innerJoin(characters, eq(sceneCharacters.characterId, characters.id))
      .where(eq(characters.projectId, projectId)),
  ]);

  const map = new Map<string, Pick<Scene, "id" | "heading" | "sceneNumber">[]>();
  for (const row of links) {
    const arr = map.get(row.characterId) ?? [];
    arr.push({
      id: row.sceneId,
      heading: row.heading,
      sceneNumber: row.sceneNumber,
    });
    map.set(row.characterId, arr);
  }

  return chars.map((c) => ({
    ...c,
    linkedScenes: map.get(c.id) ?? [],
  }));
}

export async function createCharacter(
  projectId: string,
  input: CreateCharacterInput,
): Promise<Character> {
  const [created] = await db
    .insert(characters)
    .values({
      projectId,
      name: input.name,
      role: input.role,
      age: input.age || null,
      logline: input.logline || null,
      bio: input.bio || null,
      traits: input.traits,
      arc: input.arc || null,
      voiceNotes: input.voiceNotes || null,
    })
    .returning();

  if (!created) throw new Error("Failed to create character");
  return created;
}

export async function updateCharacter(
  projectId: string,
  characterId: string,
  input: UpdateCharacterInput,
): Promise<Character | null> {
  const [updated] = await db
    .update(characters)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(
      and(eq(characters.id, characterId), eq(characters.projectId, projectId)),
    )
    .returning();

  return updated ?? null;
}

export async function deleteCharacter(
  projectId: string,
  characterId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(characters)
    .where(
      and(eq(characters.id, characterId), eq(characters.projectId, projectId)),
    )
    .returning({ id: characters.id });

  return deleted.length > 0;
}
