import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  characters,
  foreshadowingItems,
  plotThreads,
  scenes,
  scripts,
  secretKnowledge,
  storySecrets,
} from "@/lib/db/schema";
import { getProjectById } from "@/lib/projects/project.service";
import {
  formatContinuityReportMarkdown,
  runContinuityDiagnostics,
  type ContinuityReport,
} from "./continuity-engine";

export { formatContinuityReportMarkdown, runContinuityDiagnostics, type ContinuityReport };

export async function getProjectContinuityReport(
  projectId: string,
  ownerId: string,
): Promise<{
  projectTitle: string;
  report: ContinuityReport;
  markdown: string;
} | null> {
  const project = await getProjectById(ownerId, projectId);
  if (!project) return null;

  const projectScripts = await db
    .select({ id: scripts.id })
    .from(scripts)
    .where(eq(scripts.projectId, projectId));
  const scriptIds = projectScripts.map((s) => s.id);

  const [projectScenes, projectCharacters, secrets, threads, foreshadowing] =
    await Promise.all([
      scriptIds.length > 0
        ? db.select().from(scenes).where(inArray(scenes.scriptId, scriptIds))
        : Promise.resolve([]),
      db.select().from(characters).where(eq(characters.projectId, projectId)),
      db
        .select()
        .from(storySecrets)
        .where(eq(storySecrets.projectId, projectId)),
      db.select().from(plotThreads).where(eq(plotThreads.projectId, projectId)),
      db
        .select()
        .from(foreshadowingItems)
        .where(eq(foreshadowingItems.projectId, projectId)),
    ]);

  const secretIds = secrets.map((s) => s.id);
  const knowledge =
    secretIds.length > 0
      ? await db
          .select()
          .from(secretKnowledge)
          .where(inArray(secretKnowledge.secretId, secretIds))
      : [];

  const report = runContinuityDiagnostics({
    scenes: projectScenes,
    characters: projectCharacters,
    secrets,
    secretKnowledge: knowledge,
    plotThreads: threads,
    foreshadowing,
  });

  return {
    projectTitle: project.title,
    report,
    markdown: formatContinuityReportMarkdown(project.title, report),
  };
}
