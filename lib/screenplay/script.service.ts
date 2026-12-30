import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { AuthGuardError } from "@/lib/auth/errors";
import { requireProjectAccess } from "@/lib/auth/require-auth";
import { db } from "@/lib/db";
import {
  acts,
  scenes,
  scripts,
  sequences,
  type Act,
  type ProjectAccessRole,
  type Scene,
  type Script,
  type Sequence,
} from "@/lib/db/schema";
import type {
  CreateActInput,
  CreateScriptInput,
  CreateSequenceInput,
  UpdateScriptInput,
} from "@/lib/validators/screenplay";

export interface SequenceWithScenes extends Sequence {
  scenes: Scene[];
}

export interface ActWithSequences extends Act {
  sequences: SequenceWithScenes[];
}

export interface ScriptTree extends Script {
  acts: ActWithSequences[];
}

export function createEmptySceneDoc(heading: string): Record<string, unknown> {
  return {
    type: "doc",
    content: [
      {
        type: "sceneHeading",
        content: [{ type: "text", text: heading }],
      },
      {
        type: "action",
        content: [],
      },
    ],
  };
}

export async function listScriptsByProject(
  projectId: string,
): Promise<Script[]> {
  return db
    .select()
    .from(scripts)
    .where(eq(scripts.projectId, projectId))
    .orderBy(asc(scripts.createdAt));
}

export async function createScript(
  projectId: string,
  input: CreateScriptInput,
): Promise<ScriptTree> {
  const [script] = await db
    .insert(scripts)
    .values({
      projectId,
      title: input.title,
      subtitle: input.subtitle ?? null,
      writtenBy: input.writtenBy ?? "",
      contactInfo: input.contactInfo ?? null,
      draftNumber: 1,
    })
    .returning();

  if (!script) {
    throw new Error("Failed to create script");
  }

  const [act] = await db
    .insert(acts)
    .values({
      scriptId: script.id,
      title: "Act I",
      orderIndex: 0,
    })
    .returning();

  if (!act) {
    throw new Error("Failed to create initial act");
  }

  const [sequence] = await db
    .insert(sequences)
    .values({
      actId: act.id,
      title: "Sequence 1",
      orderIndex: 0,
    })
    .returning();

  if (!sequence) {
    throw new Error("Failed to create initial sequence");
  }

  const openingHeading = "INT. STUDIO - NIGHT";
  const [scene] = await db
    .insert(scenes)
    .values({
      scriptId: script.id,
      actId: act.id,
      sequenceId: sequence.id,
      orderIndex: 0,
      sceneNumber: "1",
      heading: openingHeading,
      screenplayBlocks: createEmptySceneDoc(openingHeading),
      version: 1,
    })
    .returning();

  return {
    ...script,
    acts: [
      {
        ...act,
        sequences: [
          {
            ...sequence,
            scenes: scene ? [scene] : [],
          },
        ],
      },
    ],
  };
}

export async function requireScriptAccess(
  scriptId: string,
  userId: string,
  minRole: ProjectAccessRole = "commenter",
): Promise<Script> {
  const [script] = await db
    .select()
    .from(scripts)
    .where(eq(scripts.id, scriptId))
    .limit(1);

  if (!script) {
    throw new AuthGuardError("Script not found", 404);
  }

  await requireProjectAccess(script.projectId, userId, minRole);
  return script;
}

export async function getScriptTree(
  scriptId: string,
  userId: string,
): Promise<ScriptTree> {
  const script = await requireScriptAccess(scriptId, userId);

  const [scriptActs, scriptScenes] = await Promise.all([
    db
      .select()
      .from(acts)
      .where(eq(acts.scriptId, script.id))
      .orderBy(asc(acts.orderIndex)),
    db
      .select()
      .from(scenes)
      .where(eq(scenes.scriptId, script.id))
      .orderBy(asc(scenes.orderIndex)),
  ]);

  const actIds = scriptActs.map((a) => a.id);
  const scriptSequences =
    actIds.length > 0
      ? await db
          .select()
          .from(sequences)
          .orderBy(asc(sequences.orderIndex))
      : [];

  const actSet = new Set(actIds);
  const filteredSequences = scriptSequences.filter((seq) =>
    actSet.has(seq.actId),
  );

  const scenesBySequence = new Map<string, Scene[]>();
  for (const scene of scriptScenes) {
    const bucket = scenesBySequence.get(scene.sequenceId) ?? [];
    bucket.push(scene);
    scenesBySequence.set(scene.sequenceId, bucket);
  }

  const sequencesByAct = new Map<string, SequenceWithScenes[]>();
  for (const seq of filteredSequences) {
    const bucket = sequencesByAct.get(seq.actId) ?? [];
    bucket.push({
      ...seq,
      scenes: scenesBySequence.get(seq.id) ?? [],
    });
    sequencesByAct.set(seq.actId, bucket);
  }

  return {
    ...script,
    acts: scriptActs.map((act) => ({
      ...act,
      sequences: sequencesByAct.get(act.id) ?? [],
    })),
  };
}

export async function updateScriptMetadata(
  scriptId: string,
  userId: string,
  input: UpdateScriptInput,
): Promise<Script> {
  await requireScriptAccess(scriptId, userId, "editor");

  const [updated] = await db
    .update(scripts)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(scripts.id, scriptId))
    .returning();

  if (!updated) {
    throw new AuthGuardError("Script not found", 404);
  }

  return updated;
}

function toRoman(num: number): string {
  const numerals: Array<[number, string]> = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let n = num;
  let result = "";
  for (const [value, symbol] of numerals) {
    while (n >= value) {
      result += symbol;
      n -= value;
    }
  }
  return result || String(num);
}

export async function createAct(
  scriptId: string,
  userId: string,
  input: CreateActInput,
): Promise<Act> {
  await requireScriptAccess(scriptId, userId, "editor");

  const existing = await db
    .select({ id: acts.id })
    .from(acts)
    .where(eq(acts.scriptId, scriptId));

  const nextOrderIndex = existing.length;
  const title = input.title?.trim() || `Act ${toRoman(nextOrderIndex + 1)}`;

  const [created] = await db
    .insert(acts)
    .values({
      scriptId,
      title,
      orderIndex: nextOrderIndex,
    })
    .returning();

  if (!created) {
    throw new Error("Failed to create act");
  }

  return created;
}

export async function createSequence(
  scriptId: string,
  userId: string,
  input: CreateSequenceInput,
): Promise<Sequence> {
  await requireScriptAccess(scriptId, userId, "editor");

  const [act] = await db
    .select({ id: acts.id })
    .from(acts)
    .where(and(eq(acts.id, input.actId), eq(acts.scriptId, scriptId)))
    .limit(1);

  if (!act) {
    throw new AuthGuardError("Act not found", 404);
  }

  const existing = await db
    .select({ id: sequences.id })
    .from(sequences)
    .where(eq(sequences.actId, input.actId));

  const nextOrderIndex = existing.length;
  const title = input.title?.trim() || `Sequence ${nextOrderIndex + 1}`;

  const [created] = await db
    .insert(sequences)
    .values({
      actId: input.actId,
      title,
      orderIndex: nextOrderIndex,
    })
    .returning();

  if (!created) {
    throw new Error("Failed to create sequence");
  }

  return created;
}
