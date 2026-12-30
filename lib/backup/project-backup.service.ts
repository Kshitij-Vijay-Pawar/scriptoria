import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  acts,
  assets,
  characterRelationships,
  characters,
  locations,
  memoryEntries,
  projects,
  props,
  scenes,
  scripts,
  sequences,
  storyboards,
  timelineEvents,
} from "@/lib/db/schema";

export const projectBackupSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  exportedAt: z.string().optional(),
  project: z.object({
    title: z.string().min(1).max(160),
    logline: z.string().nullable().optional(),
    genre: z.string().nullable().optional(),
    format: z.enum(["feature", "short", "series", "pilot"]).default("feature"),
  }),
  scripts: z
    .array(
      z.object({
        title: z.string().min(1),
        subtitle: z.string().nullable().optional(),
        writtenBy: z.string().default(""),
        contactInfo: z.string().nullable().optional(),
        draftNumber: z.number().int().min(1).default(1),
        acts: z
          .array(
            z.object({
              title: z.string().min(1),
              orderIndex: z.number().int().min(0),
              sequences: z
                .array(
                  z.object({
                    title: z.string().min(1),
                    orderIndex: z.number().int().min(0),
                    scenes: z
                      .array(
                        z.object({
                          orderIndex: z.number().int().min(0),
                          sceneNumber: z.string().nullable().optional(),
                          heading: z.string().min(1),
                          synopsis: z.string().nullable().optional(),
                          screenplayBlocks: z.record(z.string(), z.unknown()),
                        }),
                      )
                      .default([]),
                  }),
                )
                .default([]),
            }),
          )
          .default([]),
      }),
    )
    .default([]),
  characters: z
    .array(
      z.object({
        name: z.string().min(1),
        role: z.enum(["protagonist", "antagonist", "supporting", "minor"]),
        age: z.string().nullable().optional(),
        logline: z.string().nullable().optional(),
        bio: z.string().nullable().optional(),
        traits: z.array(z.string()).default([]),
        arc: z.string().nullable().optional(),
        voiceNotes: z.string().nullable().optional(),
      }),
    )
    .default([]),
  locations: z
    .array(
      z.object({
        name: z.string().min(1),
        interiorExterior: z.enum(["INT", "EXT", "INT/EXT"]),
        timeOfDayDefault: z.string().nullable().optional(),
        description: z.string().nullable().optional(),
        atmosphereNotes: z.string().nullable().optional(),
      }),
    )
    .default([]),
  props: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().nullable().optional(),
        significance: z.string().nullable().optional(),
      }),
    )
    .default([]),
  timelineEvents: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().nullable().optional(),
        storyDate: z.string().nullable().optional(),
        orderIndex: z.number().int().min(0),
      }),
    )
    .default([]),
  memories: z
    .array(
      z.object({
        memoryType: z.enum([
          "canonical",
          "character",
          "scene",
          "conversation",
          "decision",
          "semantic",
        ]),
        content: z.string().min(1),
        status: z.enum(["suggested", "approved", "rejected", "superseded"]),
      }),
    )
    .default([]),
  assetManifest: z
    .array(
      z.object({
        entityType: z.string(),
        category: z.string(),
        storageKey: z.string(),
        mimeType: z.string(),
      }),
    )
    .default([]),
});

export type ProjectBackupArchive = z.infer<typeof projectBackupSchema>;

export async function exportProjectBackup(
  projectId: string,
): Promise<ProjectBackupArchive> {
  const [projectRow] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);

  if (!projectRow) {
    throw new Error("Project not found");
  }

  const [
    projectScripts,
    projectChars,
    projectLocs,
    projectProps,
    projectTimeline,
    projectMemories,
    projectAssets,
  ] = await Promise.all([
    db.select().from(scripts).where(eq(scripts.projectId, projectId)),
    db.select().from(characters).where(eq(characters.projectId, projectId)),
    db.select().from(locations).where(eq(locations.projectId, projectId)),
    db.select().from(props).where(eq(props.projectId, projectId)),
    db.select().from(timelineEvents).where(eq(timelineEvents.projectId, projectId)),
    db.select().from(memoryEntries).where(eq(memoryEntries.projectId, projectId)),
    db.select().from(assets).where(eq(assets.projectId, projectId)),
    db
      .select()
      .from(characterRelationships)
      .where(eq(characterRelationships.projectId, projectId)),
    db.select().from(storyboards).where(eq(storyboards.projectId, projectId)),
  ]);

  const serializedScripts = await Promise.all(
    projectScripts.map(async (script) => {
      const [scriptActs, scriptScenes] = await Promise.all([
        db.select().from(acts).where(eq(acts.scriptId, script.id)),
        db.select().from(scenes).where(eq(scenes.scriptId, script.id)),
      ]);

      const serializedActs = await Promise.all(
        scriptActs.map(async (act) => {
          const actSequences = await db
            .select()
            .from(sequences)
            .where(eq(sequences.actId, act.id));

          return {
            title: act.title,
            orderIndex: act.orderIndex,
            sequences: actSequences.map((seq) => ({
              title: seq.title,
              orderIndex: seq.orderIndex,
              scenes: scriptScenes
                .filter((s) => s.sequenceId === seq.id)
                .map((s) => ({
                  orderIndex: s.orderIndex,
                  sceneNumber: s.sceneNumber,
                  heading: s.heading,
                  synopsis: s.synopsis,
                  screenplayBlocks: s.screenplayBlocks,
                })),
            })),
          };
        }),
      );

      return {
        title: script.title,
        subtitle: script.subtitle,
        writtenBy: script.writtenBy,
        contactInfo: script.contactInfo,
        draftNumber: script.draftNumber,
        acts: serializedActs,
      };
    }),
  );

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    project: {
      title: projectRow.title,
      logline: projectRow.logline,
      genre: projectRow.genre,
      format: projectRow.format,
    },
    scripts: serializedScripts,
    characters: projectChars.map((c) => ({
      name: c.name,
      role: c.role,
      age: c.age,
      logline: c.logline,
      bio: c.bio,
      traits: c.traits,
      arc: c.arc,
      voiceNotes: c.voiceNotes,
    })),
    locations: projectLocs.map((l) => ({
      name: l.name,
      interiorExterior: l.interiorExterior,
      timeOfDayDefault: l.timeOfDayDefault,
      description: l.description,
      atmosphereNotes: l.atmosphereNotes,
    })),
    props: projectProps.map((p) => ({
      name: p.name,
      description: p.description,
      significance: p.significance,
    })),
    timelineEvents: projectTimeline.map((e) => ({
      title: e.title,
      description: e.description,
      storyDate: e.storyDate,
      orderIndex: e.orderIndex,
    })),
    memories: projectMemories.map((m) => ({
      memoryType: m.memoryType,
      content: m.content,
      status: m.status,
    })),
    assetManifest: projectAssets.map((a) => ({
      entityType: a.entityType,
      category: a.category,
      storageKey: a.storageKey,
      mimeType: a.mimeType,
    })),
  };
}

export async function restoreProjectBackup(
  ownerId: string,
  archive: ProjectBackupArchive,
): Promise<{ projectId: string; title: string }> {
  const [createdProject] = await db
    .insert(projects)
    .values({
      ownerId,
      title: archive.project.title,
      logline: archive.project.logline ?? null,
      genre: archive.project.genre ?? null,
      format: archive.project.format,
      status: "active",
    })
    .returning();

  if (!createdProject) throw new Error("Failed to restore project");
  const projectId = createdProject.id;

  for (const scriptData of archive.scripts) {
    const [createdScript] = await db
      .insert(scripts)
      .values({
        projectId,
        title: scriptData.title,
        subtitle: scriptData.subtitle ?? null,
        writtenBy: scriptData.writtenBy,
        contactInfo: scriptData.contactInfo ?? null,
        draftNumber: scriptData.draftNumber,
      })
      .returning();

    if (!createdScript) continue;

    for (const actData of scriptData.acts) {
      const [createdAct] = await db
        .insert(acts)
        .values({
          scriptId: createdScript.id,
          title: actData.title,
          orderIndex: actData.orderIndex,
        })
        .returning();

      if (!createdAct) continue;

      for (const seqData of actData.sequences) {
        const [createdSeq] = await db
          .insert(sequences)
          .values({
            actId: createdAct.id,
            title: seqData.title,
            orderIndex: seqData.orderIndex,
          })
          .returning();

        if (!createdSeq) continue;

        if (seqData.scenes.length > 0) {
          await db.insert(scenes).values(
            seqData.scenes.map((sc) => ({
              scriptId: createdScript.id,
              actId: createdAct.id,
              sequenceId: createdSeq.id,
              orderIndex: sc.orderIndex,
              sceneNumber: sc.sceneNumber ?? null,
              heading: sc.heading,
              synopsis: sc.synopsis ?? null,
              screenplayBlocks: sc.screenplayBlocks,
              version: 1,
            })),
          );
        }
      }
    }
  }

  if (archive.characters.length > 0) {
    await db.insert(characters).values(
      archive.characters.map((c) => ({
        projectId,
        name: c.name,
        role: c.role,
        age: c.age ?? null,
        logline: c.logline ?? null,
        bio: c.bio ?? null,
        traits: c.traits,
        arc: c.arc ?? null,
        voiceNotes: c.voiceNotes ?? null,
      })),
    );
  }

  if (archive.locations.length > 0) {
    await db.insert(locations).values(
      archive.locations.map((l) => ({
        projectId,
        name: l.name,
        interiorExterior: l.interiorExterior,
        timeOfDayDefault: l.timeOfDayDefault ?? null,
        description: l.description ?? null,
        atmosphereNotes: l.atmosphereNotes ?? null,
      })),
    );
  }

  if (archive.props.length > 0) {
    await db.insert(props).values(
      archive.props.map((p) => ({
        projectId,
        name: p.name,
        description: p.description ?? null,
        significance: p.significance ?? null,
      })),
    );
  }

  if (archive.timelineEvents.length > 0) {
    await db.insert(timelineEvents).values(
      archive.timelineEvents.map((e) => ({
        projectId,
        title: e.title,
        description: e.description ?? null,
        storyDate: e.storyDate ?? null,
        orderIndex: e.orderIndex,
      })),
    );
  }

  if (archive.memories.length > 0) {
    await db.insert(memoryEntries).values(
      archive.memories.map((m) => ({
        projectId,
        userId: ownerId,
        memoryType: m.memoryType,
        content: m.content,
        status: m.status,
      })),
    );
  }

  return { projectId, title: createdProject.title };
}
