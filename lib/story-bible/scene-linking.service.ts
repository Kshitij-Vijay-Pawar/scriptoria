import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  characters,
  locations,
  sceneCharacters,
  sceneLocations,
  scripts,
  type Character,
  type Location,
} from "@/lib/db/schema";

interface TiptapNode {
  type?: string;
  text?: string;
  content?: TiptapNode[];
}

function extractText(node: TiptapNode): string {
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractText).join("");
}

/**
 * Pure extraction helper: parses Character blocks and SceneHeading blocks
 * from Tiptap screenplay JSON to return normalized candidate names.
 */
export function extractSceneEntityMentions(
  heading: string,
  screenplayBlocks: Record<string, unknown>,
): { characterNames: string[]; headingTexts: string[] } {
  const doc = screenplayBlocks as unknown as TiptapNode;
  const blocks = Array.isArray(doc?.content) ? doc.content : [];

  const characterSet = new Set<string>();
  const headingSet = new Set<string>();

  if (heading.trim()) {
    headingSet.add(heading.trim().toUpperCase());
  }

  for (const block of blocks) {
    const text = extractText(block).trim();
    if (!text) continue;

    if (block.type === "character") {
      // Strip parenthetical extensions like (O.S.), (V.O.), (CONT'D)
      const normalized = text.replace(/\s*\([^)]*\)\s*/g, "").trim().toUpperCase();
      if (normalized) characterSet.add(normalized);
    } else if (block.type === "sceneHeading") {
      headingSet.add(text.toUpperCase());
    }
  }

  return {
    characterNames: Array.from(characterSet),
    headingTexts: Array.from(headingSet),
  };
}

/**
 * Automatically links known project characters & locations to a saved scene.
 * Preserves any manually linked entries (`isAutoDetected = false`).
 */
export async function syncSceneEntityLinks(
  sceneId: string,
  scriptId: string,
  heading: string,
  screenplayBlocks: Record<string, unknown>,
): Promise<void> {
  const [scriptRow] = await db
    .select({ projectId: scripts.projectId })
    .from(scripts)
    .where(eq(scripts.id, scriptId))
    .limit(1);

  if (!scriptRow) return;
  const { projectId } = scriptRow;

  const { characterNames, headingTexts } = extractSceneEntityMentions(
    heading,
    screenplayBlocks,
  );

  const [projectChars, projectLocs] = await Promise.all([
    db
      .select({ id: characters.id, name: characters.name })
      .from(characters)
      .where(eq(characters.projectId, projectId)),
    db
      .select({ id: locations.id, name: locations.name })
      .from(locations)
      .where(eq(locations.projectId, projectId)),
  ]);

  const matchedCharIds = projectChars
    .filter((c) => characterNames.includes(c.name.trim().toUpperCase()))
    .map((c) => c.id);

  const matchedLocIds = projectLocs
    .filter((loc) => {
      const upper = loc.name.trim().toUpperCase();
      return upper.length > 0 && headingTexts.some((h) => h.includes(upper));
    })
    .map((loc) => loc.id);

  // Replace only auto-detected links so manual links are preserved
  await db
    .delete(sceneCharacters)
    .where(
      and(
        eq(sceneCharacters.sceneId, sceneId),
        eq(sceneCharacters.isAutoDetected, true),
      ),
    );

  if (matchedCharIds.length > 0) {
    await db
      .insert(sceneCharacters)
      .values(
        matchedCharIds.map((characterId) => ({
          sceneId,
          characterId,
          isAutoDetected: true,
        })),
      )
      .onConflictDoNothing();
  }

  await db
    .delete(sceneLocations)
    .where(
      and(
        eq(sceneLocations.sceneId, sceneId),
        eq(sceneLocations.isAutoDetected, true),
      ),
    );

  if (matchedLocIds.length > 0) {
    await db
      .insert(sceneLocations)
      .values(
        matchedLocIds.map((locationId) => ({
          sceneId,
          locationId,
          isAutoDetected: true,
        })),
      )
      .onConflictDoNothing();
  }
}

export async function getSceneLinkedEntities(sceneId: string): Promise<{
  characters: Character[];
  locations: Location[];
}> {
  const [linkedChars, linkedLocs] = await Promise.all([
    db
      .select({ character: characters })
      .from(sceneCharacters)
      .innerJoin(characters, eq(sceneCharacters.characterId, characters.id))
      .where(eq(sceneCharacters.sceneId, sceneId)),
    db
      .select({ location: locations })
      .from(sceneLocations)
      .innerJoin(locations, eq(sceneLocations.locationId, locations.id))
      .where(eq(sceneLocations.sceneId, sceneId)),
  ]);

  return {
    characters: linkedChars.map((r) => r.character),
    locations: linkedLocs.map((r) => r.location),
  };
}
