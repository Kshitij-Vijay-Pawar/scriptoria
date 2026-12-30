import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  characters,
  entityAliases,
  ideaInbox,
  locations,
  projects,
  props,
  sceneCharacters,
  sceneLocations,
  sceneMentions,
  sceneProps,
  scenes,
  scripts,
  timelineEvents,
  type EntityAlias,
  type MentionEntityType,
} from "@/lib/db/schema";

export interface MentionCandidate {
  entityType: MentionEntityType;
  entityId: string;
  label: string;
  subtitle?: string;
  badge?: string;
  avatarUrl?: string | null;
  aliases: string[];
  appearanceCount: number;
}

export interface EntityInspectorResult {
  entityType: MentionEntityType;
  entityId: string;
  name: string;
  subtitle?: string;
  badge?: string;
  description?: string | null;
  avatarUrl?: string | null;
  aliases: string[];
  appearances: Array<{
    sceneId: string;
    heading: string;
    sceneNumber: string | null;
  }>;
  profileHref: string;
}

export interface GlobalSearchResultItem {
  id: string;
  kind: "scene" | "character" | "location" | "prop" | "event" | "idea";
  title: string;
  snippet: string;
  href: string;
  sceneId?: string;
}

async function assertProjectOwner(projectId: string, ownerId: string) {
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, ownerId)))
    .limit(1);
  if (!project) {
    throw new Error("Project not found");
  }
}

function extractPlainTextFromBlocks(blocks: unknown): string {
  if (!blocks || typeof blocks !== "object") return "";
  const node = blocks as {
    text?: unknown;
    attrs?: { label?: unknown };
    content?: unknown[];
  };
  if (typeof node.text === "string") return node.text;
  if (node.attrs && typeof node.attrs.label === "string") {
    return node.attrs.label;
  }
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractPlainTextFromBlocks).join(" ");
}

export async function searchMentionableEntities(
  projectId: string,
  ownerId: string,
  options: { entityType?: MentionEntityType; query?: string } = {},
): Promise<MentionCandidate[]> {
  await assertProjectOwner(projectId, ownerId);

  const q = (options.query ?? "").trim().toLowerCase();
  const filterType = options.entityType;

  const [
    charRows,
    locRows,
    propRows,
    eventRows,
    scriptRows,
    aliasRows,
    mentionRows,
  ] = await Promise.all([
    !filterType || filterType === "character"
      ? db.select().from(characters).where(eq(characters.projectId, projectId))
      : Promise.resolve([]),
    !filterType || filterType === "location"
      ? db.select().from(locations).where(eq(locations.projectId, projectId))
      : Promise.resolve([]),
    !filterType || filterType === "prop"
      ? db.select().from(props).where(eq(props.projectId, projectId))
      : Promise.resolve([]),
    !filterType || filterType === "event"
      ? db
          .select()
          .from(timelineEvents)
          .where(eq(timelineEvents.projectId, projectId))
      : Promise.resolve([]),
    !filterType || filterType === "scene"
      ? db
          .select({ id: scripts.id })
          .from(scripts)
          .where(eq(scripts.projectId, projectId))
      : Promise.resolve([]),
    db
      .select()
      .from(entityAliases)
      .where(eq(entityAliases.projectId, projectId)),
    db
      .select({
        entityType: sceneMentions.entityType,
        entityId: sceneMentions.entityId,
      })
      .from(sceneMentions)
      .where(eq(sceneMentions.projectId, projectId)),
  ]);

  const scriptIds = scriptRows.map((s) => s.id);
  const sceneRows =
    scriptIds.length > 0
      ? await db
          .select()
          .from(scenes)
          .where(inArray(scenes.scriptId, scriptIds))
      : [];

  const aliasMap = new Map<string, string[]>();
  for (const a of aliasRows) {
    const key = `${a.entityType}:${a.entityId}`;
    const list = aliasMap.get(key) ?? [];
    list.push(a.alias);
    aliasMap.set(key, list);
  }

  const countMap = new Map<string, number>();
  for (const m of mentionRows) {
    const key = `${m.entityType}:${m.entityId}`;
    countMap.set(key, (countMap.get(key) ?? 0) + 1);
  }

  const candidates: MentionCandidate[] = [];

  for (const c of charRows) {
    const key = `character:${c.id}`;
    candidates.push({
      entityType: "character",
      entityId: c.id,
      label: c.name,
      subtitle: c.logline ?? c.role,
      badge: c.role,
      avatarUrl: c.portraitAssetId ? `/api/assets/${c.portraitAssetId}` : null,
      aliases: aliasMap.get(key) ?? [],
      appearanceCount: countMap.get(key) ?? 0,
    });
  }

  for (const l of locRows) {
    const key = `location:${l.id}`;
    candidates.push({
      entityType: "location",
      entityId: l.id,
      label: l.name,
      subtitle: l.description ?? undefined,
      badge: l.interiorExterior,
      avatarUrl: l.referenceAssetId ? `/api/assets/${l.referenceAssetId}` : null,
      aliases: aliasMap.get(key) ?? [],
      appearanceCount: countMap.get(key) ?? 0,
    });
  }

  for (const p of propRows) {
    const key = `prop:${p.id}`;
    candidates.push({
      entityType: "prop",
      entityId: p.id,
      label: p.name,
      subtitle: p.significance ?? p.description ?? undefined,
      badge: "PROP",
      avatarUrl: null,
      aliases: aliasMap.get(key) ?? [],
      appearanceCount: countMap.get(key) ?? 0,
    });
  }

  for (const ev of eventRows) {
    const key = `event:${ev.id}`;
    candidates.push({
      entityType: "event",
      entityId: ev.id,
      label: ev.title,
      subtitle: ev.storyDate ?? ev.description ?? undefined,
      badge: "EVENT",
      avatarUrl: null,
      aliases: aliasMap.get(key) ?? [],
      appearanceCount: countMap.get(key) ?? 0,
    });
  }

  for (const sc of sceneRows) {
    const key = `scene:${sc.id}`;
    candidates.push({
      entityType: "scene",
      entityId: sc.id,
      label: sc.heading,
      subtitle: sc.synopsis ?? undefined,
      badge: sc.sceneNumber ? `SC ${sc.sceneNumber}` : "SCENE",
      avatarUrl: null,
      aliases: [],
      appearanceCount: countMap.get(key) ?? 0,
    });
  }

  const filtered = q
    ? candidates.filter((item) => {
        if (item.label.toLowerCase().includes(q)) return true;
        return item.aliases.some((alias) => alias.toLowerCase().includes(q));
      })
    : candidates;

  return filtered.sort((a, b) => {
    if (b.appearanceCount !== a.appearanceCount) {
      return b.appearanceCount - a.appearanceCount;
    }
    return a.label.localeCompare(b.label);
  });
}

export async function createEntityAlias(
  projectId: string,
  ownerId: string,
  input: {
    entityType: "character" | "location" | "prop" | "event";
    entityId: string;
    alias: string;
  },
): Promise<EntityAlias> {
  await assertProjectOwner(projectId, ownerId);

  const [created] = await db
    .insert(entityAliases)
    .values({
      projectId,
      entityType: input.entityType,
      entityId: input.entityId,
      alias: input.alias.trim(),
    })
    .returning();

  return created!;
}

export async function syncSceneMentions(
  sceneId: string,
  ownerId: string,
  mentions: Array<{
    entityType: MentionEntityType;
    entityId: string;
    blockId?: string;
  }>,
): Promise<{ syncedCount: number }> {
  const [sceneRow] = await db
    .select({ id: scenes.id, scriptId: scenes.scriptId })
    .from(scenes)
    .where(eq(scenes.id, sceneId))
    .limit(1);

  if (!sceneRow) {
    throw new Error("Scene not found");
  }

  const [scriptRow] = await db
    .select({ projectId: scripts.projectId })
    .from(scripts)
    .where(eq(scripts.id, sceneRow.scriptId))
    .limit(1);

  if (!scriptRow) {
    throw new Error("Script not found");
  }

  await assertProjectOwner(scriptRow.projectId, ownerId);
  const { projectId } = scriptRow;

  // Replace scene_mentions index for this scene
  await db.delete(sceneMentions).where(eq(sceneMentions.sceneId, sceneId));

  if (mentions.length > 0) {
    await db.insert(sceneMentions).values(
      mentions.map((m) => ({
        projectId,
        sceneId,
        entityType: m.entityType,
        entityId: m.entityId,
        blockId: m.blockId ?? null,
      })),
    );
  }

  // Sync graph tables: scene_characters, scene_locations, scene_props
  const charIds = Array.from(
    new Set(
      mentions
        .filter((m) => m.entityType === "character")
        .map((m) => m.entityId),
    ),
  );
  const locIds = Array.from(
    new Set(
      mentions
        .filter((m) => m.entityType === "location")
        .map((m) => m.entityId),
    ),
  );
  const propIds = Array.from(
    new Set(
      mentions.filter((m) => m.entityType === "prop").map((m) => m.entityId),
    ),
  );

  if (charIds.length > 0) {
    await db
      .insert(sceneCharacters)
      .values(
        charIds.map((characterId) => ({
          sceneId,
          characterId,
          isAutoDetected: true,
        })),
      )
      .onConflictDoNothing();
  }

  if (locIds.length > 0) {
    await db
      .insert(sceneLocations)
      .values(
        locIds.map((locationId) => ({
          sceneId,
          locationId,
          isAutoDetected: true,
        })),
      )
      .onConflictDoNothing();
  }

  await db
    .delete(sceneProps)
    .where(
      and(eq(sceneProps.sceneId, sceneId), eq(sceneProps.isAutoDetected, true)),
    );

  if (propIds.length > 0) {
    await db
      .insert(sceneProps)
      .values(
        propIds.map((propId) => ({
          sceneId,
          propId,
          isAutoDetected: true,
        })),
      )
      .onConflictDoNothing();
  }

  return { syncedCount: mentions.length };
}

export async function getEntityInspectorData(
  projectId: string,
  ownerId: string,
  entityType: MentionEntityType,
  entityId: string,
): Promise<EntityInspectorResult | null> {
  await assertProjectOwner(projectId, ownerId);

  const [aliasRows, mentionRows] = await Promise.all([
    db
      .select({ alias: entityAliases.alias })
      .from(entityAliases)
      .where(
        and(
          eq(entityAliases.projectId, projectId),
          eq(entityAliases.entityId, entityId),
        ),
      ),
    db
      .select({ sceneId: sceneMentions.sceneId })
      .from(sceneMentions)
      .where(
        and(
          eq(sceneMentions.projectId, projectId),
          eq(sceneMentions.entityType, entityType),
          eq(sceneMentions.entityId, entityId),
        ),
      ),
  ]);

  const sceneIds = Array.from(new Set(mentionRows.map((m) => m.sceneId)));
  const appearanceScenes =
    sceneIds.length > 0
      ? await db
          .select({
            sceneId: scenes.id,
            heading: scenes.heading,
            sceneNumber: scenes.sceneNumber,
          })
          .from(scenes)
          .where(inArray(scenes.id, sceneIds))
      : [];

  const aliases = aliasRows.map((a) => a.alias);

  if (entityType === "character") {
    const [char] = await db
      .select()
      .from(characters)
      .where(and(eq(characters.id, entityId), eq(characters.projectId, projectId)))
      .limit(1);
    if (!char) return null;
    return {
      entityType,
      entityId,
      name: char.name,
      subtitle: char.logline ?? undefined,
      badge: char.role,
      description: char.bio ?? char.arc ?? null,
      avatarUrl: char.portraitAssetId
        ? `/api/assets/${char.portraitAssetId}`
        : null,
      aliases,
      appearances: appearanceScenes,
      profileHref: `/studio/${projectId}/characters`,
    };
  }

  if (entityType === "location") {
    const [loc] = await db
      .select()
      .from(locations)
      .where(and(eq(locations.id, entityId), eq(locations.projectId, projectId)))
      .limit(1);
    if (!loc) return null;
    return {
      entityType,
      entityId,
      name: loc.name,
      subtitle: loc.timeOfDayDefault ?? undefined,
      badge: loc.interiorExterior,
      description: loc.description ?? loc.atmosphereNotes ?? null,
      avatarUrl: loc.referenceAssetId
        ? `/api/assets/${loc.referenceAssetId}`
        : null,
      aliases,
      appearances: appearanceScenes,
      profileHref: `/studio/${projectId}/locations`,
    };
  }

  if (entityType === "prop") {
    const [prop] = await db
      .select()
      .from(props)
      .where(and(eq(props.id, entityId), eq(props.projectId, projectId)))
      .limit(1);
    if (!prop) return null;
    return {
      entityType,
      entityId,
      name: prop.name,
      subtitle: prop.significance ?? undefined,
      badge: "PROP",
      description: prop.description ?? null,
      avatarUrl: null,
      aliases,
      appearances: appearanceScenes,
      profileHref: `/studio/${projectId}/locations`,
    };
  }

  if (entityType === "event") {
    const [ev] = await db
      .select()
      .from(timelineEvents)
      .where(
        and(
          eq(timelineEvents.id, entityId),
          eq(timelineEvents.projectId, projectId),
        ),
      )
      .limit(1);
    if (!ev) return null;
    return {
      entityType,
      entityId,
      name: ev.title,
      subtitle: ev.storyDate ?? undefined,
      badge: "EVENT",
      description: ev.description ?? null,
      avatarUrl: null,
      aliases,
      appearances: appearanceScenes,
      profileHref: `/studio/${projectId}/timeline`,
    };
  }

  const [sc] = await db
    .select()
    .from(scenes)
    .where(eq(scenes.id, entityId))
    .limit(1);
  if (!sc) return null;

  return {
    entityType: "scene",
    entityId,
    name: sc.heading,
    subtitle: sc.sceneNumber ? `Scene ${sc.sceneNumber}` : undefined,
    badge: "SCENE",
    description: sc.synopsis ?? null,
    avatarUrl: null,
    aliases: [],
    appearances: appearanceScenes,
    profileHref: `/studio/${projectId}/write?sceneId=${sc.id}`,
  };
}

export async function globalProjectSearch(
  projectId: string,
  ownerId: string,
  query: string,
): Promise<GlobalSearchResultItem[]> {
  await assertProjectOwner(projectId, ownerId);

  const q = query.trim().toLowerCase();
  if (!q) return [];

  const [charRows, locRows, propRows, eventRows, ideaRows, scriptRows] =
    await Promise.all([
      db.select().from(characters).where(eq(characters.projectId, projectId)),
      db.select().from(locations).where(eq(locations.projectId, projectId)),
      db.select().from(props).where(eq(props.projectId, projectId)),
      db
        .select()
        .from(timelineEvents)
        .where(eq(timelineEvents.projectId, projectId)),
      db
        .select()
        .from(ideaInbox)
        .where(eq(ideaInbox.projectId, projectId))
        .orderBy(desc(ideaInbox.createdAt)),
      db
        .select({ id: scripts.id })
        .from(scripts)
        .where(eq(scripts.projectId, projectId)),
    ]);

  const scriptIds = scriptRows.map((s) => s.id);
  const sceneRows =
    scriptIds.length > 0
      ? await db
          .select()
          .from(scenes)
          .where(inArray(scenes.scriptId, scriptIds))
      : [];

  const results: GlobalSearchResultItem[] = [];

  for (const sc of sceneRows) {
    const bodyText = extractPlainTextFromBlocks(sc.screenplayBlocks);
    const haystack = `${sc.heading} ${sc.synopsis ?? ""} ${bodyText}`.toLowerCase();
    if (haystack.includes(q)) {
      const idx = bodyText.toLowerCase().indexOf(q);
      const snippet =
        idx >= 0
          ? bodyText.slice(Math.max(0, idx - 40), idx + 100).trim()
          : sc.synopsis || bodyText.slice(0, 120);
      results.push({
        id: sc.id,
        kind: "scene",
        title: sc.heading,
        snippet,
        href: `/studio/${projectId}/write?sceneId=${sc.id}`,
        sceneId: sc.id,
      });
    }
  }

  for (const c of charRows) {
    const hay = `${c.name} ${c.logline ?? ""} ${c.bio ?? ""} ${c.arc ?? ""}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: c.id,
        kind: "character",
        title: c.name,
        snippet: c.logline ?? c.bio?.slice(0, 100) ?? c.role,
        href: `/studio/${projectId}/characters`,
      });
    }
  }

  for (const l of locRows) {
    const hay = `${l.name} ${l.description ?? ""} ${l.atmosphereNotes ?? ""}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: l.id,
        kind: "location",
        title: `${l.interiorExterior}. ${l.name}`,
        snippet: l.description ?? l.atmosphereNotes ?? "Location",
        href: `/studio/${projectId}/locations`,
      });
    }
  }

  for (const p of propRows) {
    const hay = `${p.name} ${p.description ?? ""} ${p.significance ?? ""}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: p.id,
        kind: "prop",
        title: p.name,
        snippet: p.significance ?? p.description ?? "Prop",
        href: `/studio/${projectId}/locations`,
      });
    }
  }

  for (const ev of eventRows) {
    const hay = `${ev.title} ${ev.description ?? ""} ${ev.storyDate ?? ""}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: ev.id,
        kind: "event",
        title: ev.title,
        snippet: ev.description ?? ev.storyDate ?? "Timeline Event",
        href: `/studio/${projectId}/timeline`,
      });
    }
  }

  for (const idea of ideaRows) {
    const hay = `${idea.title} ${idea.content} ${idea.tags.join(" ")}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: idea.id,
        kind: "idea",
        title: idea.title,
        snippet: idea.content.slice(0, 120) || "Idea Inbox Note",
        href: `/studio/${projectId}/write`,
      });
    }
  }

  return results.slice(0, 50);
}
