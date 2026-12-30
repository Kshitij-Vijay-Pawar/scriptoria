import type {
  ForeshadowingStatus,
  PlotThreadStatus,
  SecretKnowledgeState,
} from "@/lib/db/schema/trackers";

export type ContinuitySeverity = "high" | "medium" | "low";
export type ContinuityCategory =
  | "secret_leak"
  | "unresolved_subplot"
  | "orphaned_foreshadowing"
  | "weak_motivation"
  | "pacing_or_repetition"
  | "timeline_contradiction";

export interface ContinuityIssue {
  id: string;
  category: ContinuityCategory;
  severity: ContinuitySeverity;
  title: string;
  description: string;
  sceneId?: string | null;
  sceneHeading?: string | null;
  suggestion: string;
}

export interface ContinuityReport {
  generatedAt: string;
  readOnly: true;
  totalIssues: number;
  bySeverity: Record<ContinuitySeverity, number>;
  issues: ContinuityIssue[];
}

export function resolveSecretStateAtScene(params: {
  knowledgeRecords: Array<{
    secretId: string;
    characterId: string;
    state: SecretKnowledgeState;
    changedInSceneId?: string | null;
  }>;
  secretId: string;
  characterId: string;
  sceneOrderMap: Map<string, number>;
  targetSceneId: string;
}): SecretKnowledgeState {
  const { knowledgeRecords, secretId, characterId, sceneOrderMap, targetSceneId } =
    params;
  const targetOrder = sceneOrderMap.get(targetSceneId) ?? Number.MAX_SAFE_INTEGER;

  const matching = knowledgeRecords
    .filter((r) => r.secretId === secretId && r.characterId === characterId)
    .map((r) => ({
      state: r.state,
      order: r.changedInSceneId
        ? (sceneOrderMap.get(r.changedInSceneId) ?? -1)
        : -1,
    }))
    .filter((r) => r.order <= targetOrder)
    .sort((a, b) => b.order - a.order);

  return matching[0]?.state ?? "unaware";
}

export function runContinuityDiagnostics(params: {
  scenes: Array<{
    id: string;
    orderIndex: number;
    sceneNumber: string | null;
    heading: string;
    synopsis?: string | null;
    objective?: string | null;
    conflict?: string | null;
    screenplayBlocks?: Record<string, unknown> | null;
  }>;
  characters: Array<{
    id: string;
    name: string;
    role: string;
    motivation?: string | null;
    goals?: string | null;
  }>;
  secrets: Array<{
    id: string;
    title: string;
    description: string;
    status: string;
    revealSceneId?: string | null;
  }>;
  secretKnowledge: Array<{
    secretId: string;
    characterId: string;
    state: SecretKnowledgeState;
    changedInSceneId?: string | null;
  }>;
  plotThreads: Array<{
    id: string;
    title: string;
    status: PlotThreadStatus;
    startSceneId?: string | null;
    resolutionSceneId?: string | null;
  }>;
  foreshadowing: Array<{
    id: string;
    setupSceneId: string;
    setupNote: string;
    payoffSceneId?: string | null;
    status: ForeshadowingStatus;
  }>;
}): ContinuityReport {
  const issues: ContinuityIssue[] = [];
  const orderedScenes = [...params.scenes].sort(
    (a, b) => a.orderIndex - b.orderIndex,
  );
  const sceneMap = new Map(orderedScenes.map((s) => [s.id, s]));
  const sceneOrderMap = new Map(
    orderedScenes.map((s, idx) => [s.id, idx]),
  );

  // 1. Unresolved plot threads
  for (const thread of params.plotThreads) {
    if (
      (thread.status === "open" || thread.status === "active") &&
      !thread.resolutionSceneId
    ) {
      const startScene = thread.startSceneId
        ? sceneMap.get(thread.startSceneId)
        : null;
      issues.push({
        id: `thread-${thread.id}`,
        category: "unresolved_subplot",
        severity: "high",
        title: `Unresolved plot thread: ${thread.title}`,
        description: `Plot thread "${thread.title}" is currently marked "${thread.status}" with no linked resolution scene.`,
        sceneId: startScene?.id ?? null,
        sceneHeading: startScene?.heading ?? null,
        suggestion:
          "Link a resolution scene in the Plot Thread Tracker or intentionally mark the thread as abandoned.",
      });
    }
  }

  // 2. Orphaned foreshadowing clues
  for (const item of params.foreshadowing) {
    if (
      item.status === "orphaned" ||
      (item.status === "planted" && !item.payoffSceneId)
    ) {
      const setupScene = sceneMap.get(item.setupSceneId);
      issues.push({
        id: `foreshadow-${item.id}`,
        category: "orphaned_foreshadowing",
        severity: "medium",
        title: "Orphaned foreshadowing setup",
        description: `Planted clue "${item.setupNote.slice(0, 120)}" has no payoff scene linked.`,
        sceneId: setupScene?.id ?? item.setupSceneId,
        sceneHeading: setupScene?.heading ?? null,
        suggestion:
          "Add a payoff scene in the Foreshadowing Tracker or remove the unused setup.",
      });
    } else if (item.payoffSceneId) {
      const setupOrder = sceneOrderMap.get(item.setupSceneId);
      const payoffOrder = sceneOrderMap.get(item.payoffSceneId);
      if (
        setupOrder !== undefined &&
        payoffOrder !== undefined &&
        payoffOrder < setupOrder
      ) {
        const payoffScene = sceneMap.get(item.payoffSceneId);
        issues.push({
          id: `foreshadow-order-${item.id}`,
          category: "timeline_contradiction",
          severity: "high",
          title: "Foreshadowing payoff occurs before setup",
          description: `Payoff for "${item.setupNote.slice(0, 80)}" appears earlier in the script than its setup scene.`,
          sceneId: payoffScene?.id ?? item.payoffSceneId,
          sceneHeading: payoffScene?.heading ?? null,
          suggestion:
            "Reorder the scenes or update the setup/payoff scene links.",
        });
      }
    }
  }

  // 3. Weak character motivation (for protagonists/antagonists)
  for (const character of params.characters) {
    if (
      (character.role === "protagonist" || character.role === "antagonist") &&
      !character.motivation?.trim() &&
      !character.goals?.trim()
    ) {
      issues.push({
        id: `motivation-${character.id}`,
        category: "weak_motivation",
        severity: "medium",
        title: `Missing core motivation: ${character.name}`,
        description: `${character.name} (${character.role}) has no documented motivation or goals in the Character Bible.`,
        suggestion:
          "Define their motivation, goals, and fears in the expanded Character Studio to anchor scene conflicts.",
      });
    }
  }

  // 4. Secret leak detection: unaware character speaking about secret keywords
  for (const secret of params.secrets) {
    const keyword = secret.title.trim().toLowerCase();
    if (keyword.length < 4) continue;

    for (const scene of orderedScenes) {
      const content = (
        scene.screenplayBlocks as { content?: Array<{ type?: string; content?: Array<{ text?: string }> }> } | null
      )?.content;
      if (!Array.isArray(content)) continue;

      let activeSpeaker: string | null = null;
      for (const node of content) {
        const text = Array.isArray(node.content)
          ? node.content.map((c) => c?.text ?? "").join("").trim()
          : "";
        if (!text) continue;

        if (node.type === "character") {
          activeSpeaker = text.replace(/\s*\(.*\)$/, "").trim().toLowerCase();
        } else if (node.type === "dialogue" && activeSpeaker) {
          if (text.toLowerCase().includes(keyword)) {
            const matchedChar = params.characters.find(
              (c) => c.name.trim().toLowerCase() === activeSpeaker,
            );
            if (matchedChar) {
              const state = resolveSecretStateAtScene({
                knowledgeRecords: params.secretKnowledge,
                secretId: secret.id,
                characterId: matchedChar.id,
                sceneOrderMap,
                targetSceneId: scene.id,
              });
              if (state === "unaware") {
                issues.push({
                  id: `secret-leak-${secret.id}-${scene.id}-${matchedChar.id}`,
                  category: "secret_leak",
                  severity: "high",
                  title: `Potential secret leak by ${matchedChar.name}`,
                  description: `${matchedChar.name} is marked "unaware" of "${secret.title}" in this scene, yet their dialogue references it.`,
                  sceneId: scene.id,
                  sceneHeading: scene.heading,
                  suggestion:
                    "Revise the dialogue or update the character's knowledge state in the Secret Tracker.",
                });
              }
            }
          }
        }
      }
    }
  }

  // 5. Scene pacing / missing objective or conflict
  for (const scene of orderedScenes) {
    if (!scene.objective?.trim() && !scene.conflict?.trim()) {
      issues.push({
        id: `pacing-${scene.id}`,
        category: "pacing_or_repetition",
        severity: "low",
        title: `Scene lacks stated objective & conflict`,
        description: `${scene.heading} has neither a Scene Objective nor Conflict recorded in its metadata.`,
        sceneId: scene.id,
        sceneHeading: scene.heading,
        suggestion:
          "Add a Scene Objective and Conflict in the Scene Management Panel to sharpen dramatic momentum.",
      });
    }
  }

  const bySeverity: Record<ContinuitySeverity, number> = {
    high: issues.filter((i) => i.severity === "high").length,
    medium: issues.filter((i) => i.severity === "medium").length,
    low: issues.filter((i) => i.severity === "low").length,
  };

  return {
    generatedAt: new Date().toISOString(),
    readOnly: true,
    totalIssues: issues.length,
    bySeverity,
    issues,
  };
}

export function formatContinuityReportMarkdown(
  projectTitle: string,
  report: ContinuityReport,
): string {
  const lines: string[] = [
    `# Story Continuity Report — ${projectTitle}`,
    `Generated: ${report.generatedAt}`,
    "",
    `Total Issues: **${report.totalIssues}** (High: ${report.bySeverity.high}, Medium: ${report.bySeverity.medium}, Low: ${report.bySeverity.low})`,
    "",
  ];

  if (report.issues.length === 0) {
    lines.push("No continuity issues detected.");
    return lines.join("\n");
  }

  for (const issue of report.issues) {
    lines.push(`## [${issue.severity.toUpperCase()}] ${issue.title}`);
    if (issue.sceneHeading) {
      lines.push(`- **Scene:** ${issue.sceneHeading}`);
    }
    lines.push(`- **Category:** ${issue.category.replaceAll("_", " ")}`);
    lines.push(`- **Details:** ${issue.description}`);
    lines.push(`- **Suggestion:** ${issue.suggestion}`);
    lines.push("");
  }

  return lines.join("\n");
}
