import type { JSONContent } from "@tiptap/react";
import type { MentionEntityType } from "@/lib/db/schema/mentions";

export type MentionTriggerSymbol = "@" | "#" | "!" | "^" | "[[" | "/";

export interface DetectedTrigger {
  trigger: MentionTriggerSymbol;
  entityType: MentionEntityType | "command";
  query: string;
  /** Number of characters from the trigger start to the cursor (inclusive of trigger) */
  matchLength: number;
}

export interface ParsedSceneHeading {
  sceneType: "INT" | "EXT" | "INT/EXT" | null;
  location: string;
  timeOfDay: string | null;
  isComplete: boolean;
}

const KNOWN_TIMES_OF_DAY = [
  "DAY",
  "NIGHT",
  "MORNING",
  "EVENING",
  "CONTINUOUS",
  "DAWN",
  "DUSK",
  "LATER",
  "MOMENTS LATER",
  "SAME",
] as const;

/**
 * Parses a screenplay scene heading such as:
 * "INT. POLICE STATION – NIGHT" or "INT./EXT. CAR - CONTINUOUS"
 */
export function parseSceneHeading(raw: string): ParsedSceneHeading {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { sceneType: null, location: "", timeOfDay: null, isComplete: false };
  }

  const prefixMatch = trimmed.match(/^(INT\.?\/EXT\.?|EXT\.?\/INT\.?|INT\.?|EXT\.?)\s+(.*)$/i);
  if (!prefixMatch) {
    return {
      sceneType: null,
      location: trimmed,
      timeOfDay: null,
      isComplete: false,
    };
  }

  const rawPrefix = prefixMatch[1]!.toUpperCase().replace(/\./g, "");
  const sceneType: "INT" | "EXT" | "INT/EXT" =
    rawPrefix.includes("/")
      ? "INT/EXT"
      : rawPrefix === "EXT"
        ? "EXT"
        : "INT";

  const rest = prefixMatch[2]!.trim();
  // Split on hyphen, en-dash, or em-dash surrounded by spaces
  const dashParts = rest.split(/\s+[-–—]\s+/);
  let location = rest;
  let timeOfDay: string | null = null;

  if (dashParts.length >= 2) {
    const lastPart = dashParts[dashParts.length - 1]!.trim().toUpperCase();
    const matchedTime = KNOWN_TIMES_OF_DAY.find((t) => t === lastPart);
    if (matchedTime || lastPart.length > 0) {
      timeOfDay = matchedTime ?? lastPart;
      location = dashParts.slice(0, -1).join(" - ").trim();
    }
  }

  return {
    sceneType,
    location,
    timeOfDay,
    isComplete: Boolean(sceneType && location && timeOfDay),
  };
}

/**
 * Detects an active mention or slash-command trigger immediately before the cursor.
 * Returns null if no trigger is active (safe dialogue escaping).
 */
export function detectMentionTrigger(
  textBeforeCursor: string,
): DetectedTrigger | null {
  if (!textBeforeCursor) return null;

  // Check `[[` scene/document link first (two-character trigger)
  const doubleBracket = textBeforeCursor.match(/(?:^|\s)(\[\[([^\]]*))$/);
  if (doubleBracket) {
    return {
      trigger: "[[",
      entityType: "scene",
      query: doubleBracket[2] ?? "",
      matchLength: doubleBracket[1]!.length,
    };
  }

  // Single-character triggers: @, #, !, ^, /
  const singleMatch = textBeforeCursor.match(/(?:^|\s)([@#!^/])([^\s@#!^/]*)$/);
  if (!singleMatch) return null;

  const symbol = singleMatch[1] as "@" | "#" | "!" | "^" | "/";
  const query = singleMatch[2] ?? "";

  const typeMap: Record<
    "@" | "#" | "!" | "^" | "/",
    MentionEntityType | "command"
  > = {
    "@": "character",
    "#": "location",
    "!": "prop",
    "^": "event",
    "/": "command",
  };

  return {
    trigger: symbol,
    entityType: typeMap[symbol],
    query,
    matchLength: 1 + query.length,
  };
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Returns existing names/aliases that closely match a proposed new entity name
 * to warn writers before creating duplicates.
 */
export function findNearDuplicates(
  proposedName: string,
  existingNames: string[],
): string[] {
  const norm = normalizeName(proposedName);
  if (norm.length < 2) return [];

  return existingNames.filter((existing) => {
    const existingNorm = normalizeName(existing);
    if (!existingNorm) return false;
    return (
      existingNorm === norm ||
      existingNorm.includes(norm) ||
      norm.includes(existingNorm)
    );
  });
}

export interface ExtractedMentionRef {
  entityType: MentionEntityType;
  entityId: string;
  blockId?: string;
}

/**
 * Walks a Tiptap JSON document and extracts all structured `entityMention` nodes
 * for automatic graph sync (`scene_mentions`, `scene_characters`, `scene_locations`, `scene_props`).
 */
export function extractStructuredMentions(
  doc: JSONContent,
): ExtractedMentionRef[] {
  const results: ExtractedMentionRef[] = [];

  function walk(node: JSONContent, blockIndex?: number) {
    if (node.type === "entityMention" && node.attrs) {
      const entityType = node.attrs.entityType as MentionEntityType | undefined;
      const entityId = node.attrs.entityId as string | undefined;
      if (entityType && entityId) {
        results.push({
          entityType,
          entityId,
          blockId: blockIndex !== undefined ? `block-${blockIndex}` : undefined,
        });
      }
      return;
    }

    if (Array.isArray(node.content)) {
      node.content.forEach((child, idx) => {
        walk(child, blockIndex ?? idx);
      });
    }
  }

  walk(doc);
  return results;
}
