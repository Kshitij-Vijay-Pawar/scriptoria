import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, requireProjectAccess } from "@/lib/auth/require-auth";
import { toErrorResponse } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  acts,
  characters,
  locations,
  scenes,
  scripts,
  sequences,
  timelineEvents,
  visualBoards,
} from "@/lib/db/schema";
import {
  applyPatchToText,
  extractScenePlainText,
  plainTextToScreenplayDoc,
  type CopilotAction,
} from "@/lib/ai/copilot-actions";
import {
  buildExcalidrawStateFromSpec,
  buildStructuredGraphStateFromSpec,
} from "@/lib/boards/ai-board-layout";
import { resolveEngineForBoardType } from "@/features/boards/board-engine-helpers";
import { createSceneVersion } from "@/lib/screenplay/scene-version.service";

const boardDrawingSpecSchema = z.object({
  mode: z.enum(["append", "replace"]).optional(),
  nodes: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        label: z.string().min(1).max(240),
        subtitle: z.string().max(300).optional(),
        shape: z.string().max(40).optional(),
        color: z.string().max(40).optional(),
        group: z.string().max(120).optional(),
        x: z.number().optional(),
        y: z.number().optional(),
        kind: z.string().max(40).optional(),
        badge: z.string().max(120).optional(),
      }),
    )
    .max(80),
  edges: z
    .array(
      z.object({
        from: z.string().min(1).max(120),
        to: z.string().min(1).max(120),
        label: z.string().max(160).optional(),
        dashed: z.boolean().optional(),
        color: z.string().max(40).optional(),
      }),
    )
    .max(120)
    .optional(),
});

const visualBoardTypeSchema = z.enum([
  "main",
  "relationship",
  "conspiracy",
  "timeline",
  "flowchart",
  "character",
  "location",
  "mood",
  "scene",
  "prop",
  "costume",
  "story_arc",
]);

const copilotActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("update_scene"),
    sceneId: z.string().uuid(),
    sceneHeading: z.string().optional(),
    summary: z.string().default("Update scene"),
    mode: z.enum(["patch", "replace"]).default("patch"),
    findText: z.string().optional(),
    replaceText: z.string().optional(),
    newContent: z.string().optional(),
  }),
  z.object({
    type: z.literal("create_scene"),
    actId: z.string().optional(),
    actTitle: z.string().optional(),
    sequenceId: z.string().optional(),
    sequenceTitle: z.string().optional(),
    heading: z.string().min(1).max(200),
    content: z.string().default(""),
    summary: z.string().default("Create scene"),
  }),
  z.object({
    type: z.literal("delete_scene"),
    sceneId: z.string().uuid(),
    sceneHeading: z.string().optional(),
    summary: z.string().default("Delete scene"),
  }),
  z.object({
    type: z.literal("create_act"),
    actId: z.string().optional(),
    title: z.string().min(1).max(160),
    sequenceTitle: z.string().max(160).optional(),
    summary: z.string().default("Create act"),
  }),
  z.object({
    type: z.literal("delete_act"),
    actId: z.string().uuid(),
    actTitle: z.string().optional(),
    summary: z.string().default("Delete act"),
  }),
  z.object({
    type: z.literal("create_sequence"),
    actId: z.string().optional(),
    actTitle: z.string().optional(),
    title: z.string().min(1).max(160),
    summary: z.string().default("Create sequence"),
  }),
  z.object({
    type: z.literal("delete_sequence"),
    sequenceId: z.string().uuid(),
    sequenceTitle: z.string().optional(),
    summary: z.string().default("Delete sequence"),
  }),
  z.object({
    type: z.literal("create_character"),
    name: z.string().min(1).max(160),
    role: z
      .enum(["protagonist", "antagonist", "supporting", "minor"])
      .optional(),
    age: z.string().max(60).optional(),
    logline: z.string().max(500).optional(),
    bio: z.string().max(4000).optional(),
    arc: z.string().max(2000).optional(),
    voiceNotes: z.string().max(2000).optional(),
    motivation: z.string().max(2000).optional(),
    goals: z.string().max(2000).optional(),
    fears: z.string().max(2000).optional(),
    secrets: z.string().max(2000).optional(),
    summary: z.string().default("Create character"),
  }),
  z.object({
    type: z.literal("update_character"),
    characterId: z.string().uuid(),
    name: z.string().min(1).max(160).optional(),
    role: z
      .enum(["protagonist", "antagonist", "supporting", "minor"])
      .optional(),
    age: z.string().max(60).optional(),
    logline: z.string().max(500).optional(),
    bio: z.string().max(4000).optional(),
    arc: z.string().max(2000).optional(),
    voiceNotes: z.string().max(2000).optional(),
    motivation: z.string().max(2000).optional(),
    goals: z.string().max(2000).optional(),
    fears: z.string().max(2000).optional(),
    secrets: z.string().max(2000).optional(),
    summary: z.string().default("Update character"),
  }),
  z.object({
    type: z.literal("delete_character"),
    characterId: z.string().uuid(),
    name: z.string().optional(),
    summary: z.string().default("Delete character"),
  }),
  z.object({
    type: z.literal("create_location"),
    name: z.string().min(1).max(160),
    interiorExterior: z.enum(["INT", "EXT", "INT/EXT"]).optional(),
    timeOfDayDefault: z.string().max(80).optional(),
    description: z.string().max(4000).optional(),
    atmosphereNotes: z.string().max(2000).optional(),
    summary: z.string().default("Create location"),
  }),
  z.object({
    type: z.literal("update_location"),
    locationId: z.string().uuid(),
    name: z.string().min(1).max(160).optional(),
    interiorExterior: z.enum(["INT", "EXT", "INT/EXT"]).optional(),
    timeOfDayDefault: z.string().max(80).optional(),
    description: z.string().max(4000).optional(),
    atmosphereNotes: z.string().max(2000).optional(),
    summary: z.string().default("Update location"),
  }),
  z.object({
    type: z.literal("delete_location"),
    locationId: z.string().uuid(),
    name: z.string().optional(),
    summary: z.string().default("Delete location"),
  }),
  z.object({
    type: z.literal("create_timeline_event"),
    title: z.string().min(1).max(200),
    description: z.string().max(4000).optional(),
    storyDate: z.string().max(120).optional(),
    orderIndex: z.number().int().min(0).optional(),
    linkedSceneId: z.string().uuid().nullable().optional(),
    summary: z.string().default("Create timeline event"),
  }),
  z.object({
    type: z.literal("update_timeline_event"),
    eventId: z.string().uuid(),
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(4000).optional(),
    storyDate: z.string().max(120).optional(),
    orderIndex: z.number().int().min(0).optional(),
    linkedSceneId: z.string().uuid().nullable().optional(),
    summary: z.string().default("Update timeline event"),
  }),
  z.object({
    type: z.literal("delete_timeline_event"),
    eventId: z.string().uuid(),
    title: z.string().optional(),
    summary: z.string().default("Delete timeline event"),
  }),
  z.object({
    type: z.literal("create_board"),
    title: z.string().min(1).max(160),
    boardType: visualBoardTypeSchema.optional(),
    drawing: boardDrawingSpecSchema.optional(),
    summary: z.string().default("Create visual board"),
  }),
  z.object({
    type: z.literal("update_board"),
    boardId: z.string().min(1),
    boardTitle: z.string().optional(),
    newTitle: z.string().min(1).max(160).optional(),
    drawing: boardDrawingSpecSchema.optional(),
    summary: z.string().default("Update visual board"),
  }),
  z.object({
    type: z.literal("delete_board"),
    boardId: z.string().uuid(),
    boardTitle: z.string().optional(),
    summary: z.string().default("Delete visual board"),
  }),
]);

const applyRequestSchema = z.object({
  projectId: z.string().uuid(),
  scriptId: z.string().uuid().optional(),
  actions: z.array(copilotActionSchema).min(1).max(30),
});

const SCRIPT_ACTION_TYPES = new Set([
  "update_scene",
  "create_scene",
  "delete_scene",
  "create_act",
  "delete_act",
  "create_sequence",
  "delete_sequence",
]);

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const json = await req.json();
    const parsed = applyRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid Copilot action payload", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { projectId, scriptId: rawScriptId, actions } = parsed.data;
    await requireProjectAccess(projectId, session.user.id, "editor");

    const needsScript = actions.some((a) => SCRIPT_ACTION_TYPES.has(a.type));
    let scriptId = rawScriptId ?? "";

    if (needsScript) {
      if (!scriptId) {
        return NextResponse.json(
          { error: "scriptId is required for screenplay actions" },
          { status: 400 },
        );
      }
      const [script] = await db
        .select()
        .from(scripts)
        .where(and(eq(scripts.id, scriptId), eq(scripts.projectId, projectId)))
        .limit(1);

      if (!script) {
        return NextResponse.json({ error: "Script not found" }, { status: 404 });
      }
    }

    // Track newly created acts/sequences in this batch so subsequent actions can target them by title or temp alias
    const createdActsByTitle = new Map<string, { actId: string; defaultSeqId: string }>();
    const createdActsByAlias = new Map<string, { actId: string; defaultSeqId: string }>();
    const createdSeqsByTitle = new Map<string, { actId: string; sequenceId: string }>();

    const modifiedSceneIds: string[] = [];
    const createdSceneIds: string[] = [];
    const deletedSceneIds: string[] = [];
    const updatedStoryBible = {
      characters: false,
      locations: false,
      timeline: false,
    };
    const updatedBoards = {
      createdBoardIds: [] as string[],
      modifiedBoardIds: [] as string[],
      deletedBoardIds: [] as string[],
    };
    const results: Array<{ type: CopilotAction["type"]; ok: boolean; detail: string }> = [];

    for (const action of actions) {
      if (action.type === "create_act") {
        const existingActs = await db
          .select({ id: acts.id })
          .from(acts)
          .where(eq(acts.scriptId, scriptId));

        const [newAct] = await db
          .insert(acts)
          .values({
            scriptId,
            title: action.title.trim(),
            orderIndex: existingActs.length,
          })
          .returning();

        if (!newAct) {
          results.push({ type: "create_act", ok: false, detail: "Failed to insert act" });
          continue;
        }

        const seqTitle = action.sequenceTitle?.trim() || "Sequence 1";
        const [newSeq] = await db
          .insert(sequences)
          .values({
            actId: newAct.id,
            title: seqTitle,
            orderIndex: 0,
          })
          .returning();

        if (newSeq) {
          createdActsByTitle.set(action.title.trim().toLowerCase(), {
            actId: newAct.id,
            defaultSeqId: newSeq.id,
          });
          if (action.actId) {
            createdActsByAlias.set(action.actId.trim(), {
              actId: newAct.id,
              defaultSeqId: newSeq.id,
            });
          }
          createdSeqsByTitle.set(seqTitle.toLowerCase(), {
            actId: newAct.id,
            sequenceId: newSeq.id,
          });
        }

        results.push({
          type: "create_act",
          ok: true,
          detail: `Created act "${newAct.title}"`,
        });
      } else if (action.type === "delete_act") {
        const [deleted] = await db
          .delete(acts)
          .where(and(eq(acts.id, action.actId), eq(acts.scriptId, scriptId)))
          .returning();

        results.push({
          type: "delete_act",
          ok: Boolean(deleted),
          detail: deleted
            ? `Deleted act "${deleted.title}"`
            : `Act not found (${action.actId})`,
        });
      } else if (action.type === "create_sequence") {
        let targetActId = action.actId;
        if (!targetActId && action.actTitle) {
          const fromBatch = createdActsByTitle.get(
            action.actTitle.trim().toLowerCase(),
          );
          if (fromBatch) {
            targetActId = fromBatch.actId;
          } else {
            const allActs = await db
              .select()
              .from(acts)
              .where(eq(acts.scriptId, scriptId));
            const match = allActs.find(
              (a) => a.title.toLowerCase() === action.actTitle!.trim().toLowerCase(),
            );
            targetActId = match?.id ?? allActs[allActs.length - 1]?.id;
          }
        }
        if (!targetActId) {
          const allActs = await db
            .select()
            .from(acts)
            .where(eq(acts.scriptId, scriptId))
            .orderBy(asc(acts.orderIndex));
          targetActId = allActs[allActs.length - 1]?.id;
        }
        if (!targetActId) {
          results.push({
            type: "create_sequence",
            ok: false,
            detail: "No target act found",
          });
          continue;
        }

        const existingSeqs = await db
          .select({ id: sequences.id })
          .from(sequences)
          .where(eq(sequences.actId, targetActId));

        const [newSeq] = await db
          .insert(sequences)
          .values({
            actId: targetActId,
            title: action.title.trim(),
            orderIndex: existingSeqs.length,
          })
          .returning();

        if (newSeq) {
          createdSeqsByTitle.set(newSeq.title.toLowerCase(), {
            actId: targetActId,
            sequenceId: newSeq.id,
          });
        }

        results.push({
          type: "create_sequence",
          ok: Boolean(newSeq),
          detail: newSeq
            ? `Created sequence "${newSeq.title}"`
            : "Failed to create sequence",
        });
      } else if (action.type === "delete_sequence") {
        // Verify sequence belongs to an act of this script
        const scriptActs = await db
          .select({ id: acts.id })
          .from(acts)
          .where(eq(acts.scriptId, scriptId));
        const actIdSet = new Set(scriptActs.map((a) => a.id));

        const [seq] = await db
          .select()
          .from(sequences)
          .where(eq(sequences.id, action.sequenceId))
          .limit(1);

        if (!seq || !actIdSet.has(seq.actId)) {
          results.push({
            type: "delete_sequence",
            ok: false,
            detail: "Sequence not found",
          });
          continue;
        }

        await db.delete(sequences).where(eq(sequences.id, seq.id));
        results.push({
          type: "delete_sequence",
          ok: true,
          detail: `Deleted sequence "${seq.title}"`,
        });
      } else if (action.type === "create_scene") {
        let targetActId = action.actId;
        let targetSeqId = action.sequenceId;

        const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (targetActId && !uuidRe.test(targetActId)) {
          const aliased = createdActsByAlias.get(targetActId.trim());
          if (aliased) {
            targetActId = aliased.actId;
            targetSeqId = targetSeqId ?? aliased.defaultSeqId;
          } else {
            targetActId = undefined;
          }
        }
        if (targetSeqId && !uuidRe.test(targetSeqId)) targetSeqId = undefined;

        if (!targetSeqId && action.sequenceTitle) {
          const fromBatch = createdSeqsByTitle.get(
            action.sequenceTitle.trim().toLowerCase(),
          );
          if (fromBatch) {
            targetActId = fromBatch.actId;
            targetSeqId = fromBatch.sequenceId;
          }
        }

        if (!targetActId && action.actTitle) {
          const fromBatch = createdActsByTitle.get(
            action.actTitle.trim().toLowerCase(),
          );
          if (fromBatch) {
            targetActId = fromBatch.actId;
            targetSeqId = targetSeqId ?? fromBatch.defaultSeqId;
          }
        }

        const allActs = await db
          .select()
          .from(acts)
          .where(eq(acts.scriptId, scriptId))
          .orderBy(asc(acts.orderIndex));

        if (!targetActId) {
          if (action.actTitle) {
            const match = allActs.find(
              (a) => a.title.toLowerCase() === action.actTitle!.trim().toLowerCase(),
            );
            targetActId = match?.id;
          }
          targetActId = targetActId ?? allActs[allActs.length - 1]?.id;
        }

        if (!targetActId) {
          const [createdAct] = await db
            .insert(acts)
            .values({ scriptId, title: "Act I", orderIndex: 0 })
            .returning();
          targetActId = createdAct?.id;
        }

        if (targetActId && !targetSeqId) {
          const actSeqs = await db
            .select()
            .from(sequences)
            .where(eq(sequences.actId, targetActId))
            .orderBy(asc(sequences.orderIndex));

          if (action.sequenceTitle) {
            const match = actSeqs.find(
              (s) =>
                s.title.toLowerCase() === action.sequenceTitle!.trim().toLowerCase(),
            );
            targetSeqId = match?.id;
          }
          targetSeqId = targetSeqId ?? actSeqs[actSeqs.length - 1]?.id;

          if (!targetSeqId) {
            const [createdSeq] = await db
              .insert(sequences)
              .values({ actId: targetActId, title: "Sequence 1", orderIndex: 0 })
              .returning();
            targetSeqId = createdSeq?.id;
          }
        }

        if (!targetActId || !targetSeqId) {
          results.push({
            type: "create_scene",
            ok: false,
            detail: "Could not resolve target act/sequence",
          });
          continue;
        }

        const existingScenes = await db
          .select({ id: scenes.id })
          .from(scenes)
          .where(eq(scenes.scriptId, scriptId));

        const { doc, heading } = plainTextToScreenplayDoc(
          action.content,
          action.heading.toUpperCase(),
        );

        const [newScene] = await db
          .insert(scenes)
          .values({
            scriptId,
            actId: targetActId,
            sequenceId: targetSeqId,
            orderIndex: existingScenes.length,
            sceneNumber: String(existingScenes.length + 1),
            heading,
            screenplayBlocks: doc,
            version: 1,
          })
          .returning();

        if (newScene) {
          createdSceneIds.push(newScene.id);
        }

        results.push({
          type: "create_scene",
          ok: Boolean(newScene),
          detail: newScene
            ? `Created scene "${newScene.heading}"`
            : "Failed to create scene",
        });
      } else if (action.type === "update_scene") {
        const [existing] = await db
          .select()
          .from(scenes)
          .where(and(eq(scenes.id, action.sceneId), eq(scenes.scriptId, scriptId)))
          .limit(1);

        if (!existing) {
          results.push({
            type: "update_scene",
            ok: false,
            detail: `Scene not found (${action.sceneId})`,
          });
          continue;
        }

        // Snapshot previous version before AI modifies the scene
        await createSceneVersion(existing.id, session.user.id, "pre_ai_replace").catch(
          () => {},
        );

        const originalText = extractScenePlainText(existing.screenplayBlocks);
        let nextText = originalText;

        if (action.mode === "patch" && action.findText !== undefined) {
          const patched = applyPatchToText(
            originalText,
            action.findText,
            action.replaceText ?? "",
          );
          if (patched.matched) {
            nextText = patched.updated;
          } else if (action.newContent) {
            nextText = action.newContent;
          } else if (action.replaceText) {
            nextText = `${originalText.trimEnd()}\n${action.replaceText.trim()}`;
          }
        } else if (action.newContent) {
          nextText = action.newContent;
        } else if (action.replaceText) {
          nextText = action.replaceText;
        }

        const { doc, heading } = plainTextToScreenplayDoc(
          nextText,
          action.sceneHeading?.trim() || existing.heading,
        );

        await db
          .update(scenes)
          .set({
            heading,
            screenplayBlocks: doc,
            version: existing.version + 1,
            updatedAt: new Date(),
          })
          .where(eq(scenes.id, existing.id));

        modifiedSceneIds.push(existing.id);
        results.push({
          type: "update_scene",
          ok: true,
          detail: `Updated scene "${heading}"`,
        });
      } else if (action.type === "delete_scene") {
        const [deleted] = await db
          .delete(scenes)
          .where(and(eq(scenes.id, action.sceneId), eq(scenes.scriptId, scriptId)))
          .returning();

        if (deleted) {
          deletedSceneIds.push(deleted.id);
        }

        results.push({
          type: "delete_scene",
          ok: Boolean(deleted),
          detail: deleted
            ? `Deleted scene "${deleted.heading}"`
            : `Scene not found (${action.sceneId})`,
        });
      } else if (action.type === "create_character") {
        const [created] = await db
          .insert(characters)
          .values({
            projectId,
            name: action.name.trim(),
            role: action.role ?? "supporting",
            age: action.age ?? null,
            logline: action.logline ?? null,
            bio: action.bio ?? null,
            arc: action.arc ?? null,
            voiceNotes: action.voiceNotes ?? null,
            motivation: action.motivation ?? null,
            goals: action.goals ?? null,
            fears: action.fears ?? null,
            secrets: action.secrets ?? null,
          })
          .returning();

        if (created) updatedStoryBible.characters = true;
        results.push({
          type: "create_character",
          ok: Boolean(created),
          detail: created
            ? `Created character "${created.name}"`
            : "Failed to create character",
        });
      } else if (action.type === "update_character") {
        const patch: Record<string, unknown> = { updatedAt: new Date() };
        if (action.name !== undefined) patch.name = action.name.trim();
        if (action.role !== undefined) patch.role = action.role;
        if (action.age !== undefined) patch.age = action.age;
        if (action.logline !== undefined) patch.logline = action.logline;
        if (action.bio !== undefined) patch.bio = action.bio;
        if (action.arc !== undefined) patch.arc = action.arc;
        if (action.voiceNotes !== undefined) patch.voiceNotes = action.voiceNotes;
        if (action.motivation !== undefined) patch.motivation = action.motivation;
        if (action.goals !== undefined) patch.goals = action.goals;
        if (action.fears !== undefined) patch.fears = action.fears;
        if (action.secrets !== undefined) patch.secrets = action.secrets;

        const [updated] = await db
          .update(characters)
          .set(patch)
          .where(
            and(
              eq(characters.id, action.characterId),
              eq(characters.projectId, projectId),
            ),
          )
          .returning();

        if (updated) updatedStoryBible.characters = true;
        results.push({
          type: "update_character",
          ok: Boolean(updated),
          detail: updated
            ? `Updated character "${updated.name}"`
            : `Character not found (${action.characterId})`,
        });
      } else if (action.type === "delete_character") {
        const [deleted] = await db
          .delete(characters)
          .where(
            and(
              eq(characters.id, action.characterId),
              eq(characters.projectId, projectId),
            ),
          )
          .returning();

        if (deleted) updatedStoryBible.characters = true;
        results.push({
          type: "delete_character",
          ok: Boolean(deleted),
          detail: deleted
            ? `Deleted character "${deleted.name}"`
            : `Character not found (${action.characterId})`,
        });
      } else if (action.type === "create_location") {
        const [created] = await db
          .insert(locations)
          .values({
            projectId,
            name: action.name.trim(),
            interiorExterior: action.interiorExterior ?? "INT",
            timeOfDayDefault: action.timeOfDayDefault ?? null,
            description: action.description ?? null,
            atmosphereNotes: action.atmosphereNotes ?? null,
          })
          .returning();

        if (created) updatedStoryBible.locations = true;
        results.push({
          type: "create_location",
          ok: Boolean(created),
          detail: created
            ? `Created location "${created.name}"`
            : "Failed to create location",
        });
      } else if (action.type === "update_location") {
        const patch: Record<string, unknown> = { updatedAt: new Date() };
        if (action.name !== undefined) patch.name = action.name.trim();
        if (action.interiorExterior !== undefined) {
          patch.interiorExterior = action.interiorExterior;
        }
        if (action.timeOfDayDefault !== undefined) {
          patch.timeOfDayDefault = action.timeOfDayDefault;
        }
        if (action.description !== undefined) patch.description = action.description;
        if (action.atmosphereNotes !== undefined) {
          patch.atmosphereNotes = action.atmosphereNotes;
        }

        const [updated] = await db
          .update(locations)
          .set(patch)
          .where(
            and(
              eq(locations.id, action.locationId),
              eq(locations.projectId, projectId),
            ),
          )
          .returning();

        if (updated) updatedStoryBible.locations = true;
        results.push({
          type: "update_location",
          ok: Boolean(updated),
          detail: updated
            ? `Updated location "${updated.name}"`
            : `Location not found (${action.locationId})`,
        });
      } else if (action.type === "delete_location") {
        const [deleted] = await db
          .delete(locations)
          .where(
            and(
              eq(locations.id, action.locationId),
              eq(locations.projectId, projectId),
            ),
          )
          .returning();

        if (deleted) updatedStoryBible.locations = true;
        results.push({
          type: "delete_location",
          ok: Boolean(deleted),
          detail: deleted
            ? `Deleted location "${deleted.name}"`
            : `Location not found (${action.locationId})`,
        });
      } else if (action.type === "create_timeline_event") {
        const existingEvents = await db
          .select({ id: timelineEvents.id })
          .from(timelineEvents)
          .where(eq(timelineEvents.projectId, projectId));

        const [created] = await db
          .insert(timelineEvents)
          .values({
            projectId,
            title: action.title.trim(),
            description: action.description ?? null,
            storyDate: action.storyDate ?? null,
            orderIndex: action.orderIndex ?? existingEvents.length,
            linkedSceneId: action.linkedSceneId ?? null,
          })
          .returning();

        if (created) updatedStoryBible.timeline = true;
        results.push({
          type: "create_timeline_event",
          ok: Boolean(created),
          detail: created
            ? `Created timeline event "${created.title}"`
            : "Failed to create timeline event",
        });
      } else if (action.type === "update_timeline_event") {
        const patch: Record<string, unknown> = {};
        if (action.title !== undefined) patch.title = action.title.trim();
        if (action.description !== undefined) patch.description = action.description;
        if (action.storyDate !== undefined) patch.storyDate = action.storyDate;
        if (action.orderIndex !== undefined) patch.orderIndex = action.orderIndex;
        if (action.linkedSceneId !== undefined) {
          patch.linkedSceneId = action.linkedSceneId;
        }

        const [updated] = await db
          .update(timelineEvents)
          .set(patch)
          .where(
            and(
              eq(timelineEvents.id, action.eventId),
              eq(timelineEvents.projectId, projectId),
            ),
          )
          .returning();

        if (updated) updatedStoryBible.timeline = true;
        results.push({
          type: "update_timeline_event",
          ok: Boolean(updated),
          detail: updated
            ? `Updated timeline event "${updated.title}"`
            : `Timeline event not found (${action.eventId})`,
        });
      } else if (action.type === "delete_timeline_event") {
        const [deleted] = await db
          .delete(timelineEvents)
          .where(
            and(
              eq(timelineEvents.id, action.eventId),
              eq(timelineEvents.projectId, projectId),
            ),
          )
          .returning();

        if (deleted) updatedStoryBible.timeline = true;
        results.push({
          type: "delete_timeline_event",
          ok: Boolean(deleted),
          detail: deleted
            ? `Deleted timeline event "${deleted.title}"`
            : `Timeline event not found (${action.eventId})`,
        });
      } else if (action.type === "create_board") {
        const boardType = action.boardType ?? "main";
        const engine = resolveEngineForBoardType(boardType);
        const normalizedDrawing = action.drawing
          ? ({
              mode: action.drawing.mode,
              nodes: action.drawing.nodes.map((n) => ({
                ...n,
                shape: n.shape as never,
                kind: n.kind as never,
              })),
              edges: action.drawing.edges,
            })
          : undefined;
        const canvasStateJson =
          normalizedDrawing && normalizedDrawing.nodes.length > 0
            ? engine === "reactflow"
              ? buildStructuredGraphStateFromSpec(normalizedDrawing)
              : buildExcalidrawStateFromSpec(normalizedDrawing)
            : {};

        const [created] = await db
          .insert(visualBoards)
          .values({
            projectId,
            title: action.title.trim(),
            boardType,
            engine,
            canvasStateJson,
          })
          .returning();

        if (created) updatedBoards.createdBoardIds.push(created.id);
        results.push({
          type: "create_board",
          ok: Boolean(created),
          detail: created
            ? `Created board "${created.title}"`
            : "Failed to create board",
        });
      } else if (action.type === "update_board") {
        const uuidRe =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        let existing = uuidRe.test(action.boardId)
          ? (
              await db
                .select()
                .from(visualBoards)
                .where(
                  and(
                    eq(visualBoards.id, action.boardId),
                    eq(visualBoards.projectId, projectId),
                  ),
                )
                .limit(1)
            )[0]
          : undefined;

        if (!existing) {
          const allBoards = await db
            .select()
            .from(visualBoards)
            .where(eq(visualBoards.projectId, projectId))
            .orderBy(asc(visualBoards.createdAt));
          existing =
            (action.boardTitle
              ? allBoards.find(
                  (b) =>
                    b.title.toLowerCase() ===
                    action.boardTitle!.trim().toLowerCase(),
                )
              : undefined) ??
            allBoards.find((b) => b.boardType === "main") ??
            allBoards[0];
        }

        if (!existing) {
          results.push({
            type: "update_board",
            ok: false,
            detail: `Board not found (${action.boardId})`,
          });
          continue;
        }

        const normalizedDrawing = action.drawing
          ? ({
              mode: action.drawing.mode,
              nodes: action.drawing.nodes.map((n) => ({
                ...n,
                shape: n.shape as never,
                kind: n.kind as never,
              })),
              edges: action.drawing.edges,
            })
          : undefined;

        const nextCanvasState =
          normalizedDrawing && normalizedDrawing.nodes.length > 0
            ? existing.engine === "reactflow"
              ? buildStructuredGraphStateFromSpec(
                  normalizedDrawing,
                  existing.canvasStateJson as Record<string, unknown>,
                )
              : buildExcalidrawStateFromSpec(
                  normalizedDrawing,
                  existing.canvasStateJson as Record<string, unknown>,
                )
            : existing.canvasStateJson;

        const [updated] = await db
          .update(visualBoards)
          .set({
            ...(action.newTitle ? { title: action.newTitle.trim() } : {}),
            canvasStateJson: nextCanvasState,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(visualBoards.id, existing.id),
              eq(visualBoards.projectId, projectId),
            ),
          )
          .returning();

        if (updated) updatedBoards.modifiedBoardIds.push(updated.id);
        results.push({
          type: "update_board",
          ok: Boolean(updated),
          detail: updated
            ? `Updated board "${updated.title}"`
            : "Failed to update board",
        });
      } else if (action.type === "delete_board") {
        const allProjectBoards = await db
          .select({ id: visualBoards.id })
          .from(visualBoards)
          .where(eq(visualBoards.projectId, projectId));

        if (allProjectBoards.length <= 1) {
          results.push({
            type: "delete_board",
            ok: false,
            detail: "Cannot delete the only remaining board in the project",
          });
          continue;
        }

        const [deleted] = await db
          .delete(visualBoards)
          .where(
            and(
              eq(visualBoards.id, action.boardId),
              eq(visualBoards.projectId, projectId),
            ),
          )
          .returning();

        if (deleted) updatedBoards.deletedBoardIds.push(deleted.id);
        results.push({
          type: "delete_board",
          ok: Boolean(deleted),
          detail: deleted
            ? `Deleted board "${deleted.title}"`
            : `Board not found (${action.boardId})`,
        });
      }
    }

    return NextResponse.json({
      appliedCount: results.filter((r) => r.ok).length,
      totalCount: results.length,
      modifiedSceneIds,
      createdSceneIds,
      deletedSceneIds,
      updatedStoryBible,
      updatedBoards,
      results,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
