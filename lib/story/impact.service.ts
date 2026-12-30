import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  characterRelationships,
  plotThreads,
  scenes,
  scripts,
  storySecrets,
} from "@/lib/db/schema";
import { getProjectById } from "@/lib/projects/project.service";
import {
  analyzeChangeImpact,
  type ImpactAnalysisInput,
  type ImpactAnalysisResult,
} from "./impact-engine";

export { analyzeChangeImpact, type ImpactAnalysisInput, type ImpactAnalysisResult };

export async function runStoryChangeImpact(
  projectId: string,
  ownerId: string,
  input: ImpactAnalysisInput,
): Promise<ImpactAnalysisResult | null> {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const projectScripts = await db
    .select({ id: scripts.id })
    .from(scripts)
    .where(eq(scripts.projectId, projectId));
  const scriptIds = projectScripts.map((s) => s.id);

  const projectScenes =
    scriptIds.length > 0
      ? await db
          .select()
          .from(scenes)
          .where(inArray(scenes.scriptId, scriptIds))
      : [];

  const [relationships, threads, secrets] = await Promise.all([
    db
      .select()
      .from(characterRelationships)
      .where(eq(characterRelationships.projectId, projectId)),
    db
      .select()
      .from(plotThreads)
      .where(and(eq(plotThreads.projectId, projectId))),
    db
      .select()
      .from(storySecrets)
      .where(eq(storySecrets.projectId, projectId)),
  ]);

  return analyzeChangeImpact({
    input,
    scenes: projectScenes.map((s) => ({
      id: s.id,
      sceneNumber: s.sceneNumber,
      heading: s.heading,
      synopsis: s.synopsis,
      screenplayBlocks: s.screenplayBlocks,
    })),
    relationships: relationships.map((r) => ({
      id: r.id,
      relationshipType: r.relationshipType,
      description: r.description,
      dynamicArc: r.dynamicArc,
    })),
    plotThreads: threads.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      status: t.status,
    })),
    secrets: secrets.map((sec) => ({
      id: sec.id,
      title: sec.title,
      description: sec.description,
    })),
  });
}
