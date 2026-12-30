export interface ImpactAnalysisInput {
  entityType: "character" | "location" | "prop" | "world_entry";
  entityId?: string;
  entityName: string;
  attributeName: string;
  oldValue: string;
  newValue: string;
}

export interface ImpactedSceneHit {
  sceneId: string;
  sceneNumber: string | null;
  heading: string;
  reason: "introduction" | "location_context" | "dialogue_reference" | "action_reference";
  excerpt: string;
  suggestedRevision: string;
}

export interface ImpactedRelationshipHit {
  relationshipId: string;
  relationshipType: string;
  excerpt: string;
  suggestedRevision: string;
}

export interface ImpactedPlotThreadHit {
  threadId: string;
  title: string;
  status: string;
  excerpt: string;
  suggestedRevision: string;
}

export interface ImpactAnalysisResult {
  summary: string;
  autoModified: false;
  impactedScenes: ImpactedSceneHit[];
  impactedRelationships: ImpactedRelationshipHit[];
  impactedPlotThreads: ImpactedPlotThreadHit[];
  totalAffectedItems: number;
}

function extractTextBlocks(
  blocks: Record<string, unknown> | null | undefined,
): Array<{ type: string; text: string }> {
  if (!blocks || typeof blocks !== "object") return [];
  const content = (blocks as { content?: unknown }).content;
  if (!Array.isArray(content)) return [];

  const result: Array<{ type: string; text: string }> = [];
  for (const node of content) {
    if (!node || typeof node !== "object") continue;
    const typed = node as { type?: string; content?: Array<{ text?: string }> };
    const text = Array.isArray(typed.content)
      ? typed.content.map((c) => c?.text ?? "").join("")
      : "";
    if (text.trim()) {
      result.push({ type: typed.type ?? "action", text: text.trim() });
    }
  }
  return result;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildSuggestedRevision(
  excerpt: string,
  oldValue: string,
  newValue: string,
): string {
  const regex = new RegExp(escapeRegExp(oldValue), "gi");
  if (regex.test(excerpt)) {
    return excerpt.replace(regex, newValue);
  }
  return `Review reference in light of changing ${oldValue} → ${newValue}.`;
}

export function analyzeChangeImpact(params: {
  input: ImpactAnalysisInput;
  scenes: Array<{
    id: string;
    sceneNumber: string | null;
    heading: string;
    synopsis?: string | null;
    screenplayBlocks?: Record<string, unknown> | null;
  }>;
  relationships: Array<{
    id: string;
    relationshipType: string;
    description?: string | null;
    dynamicArc?: string | null;
  }>;
  plotThreads: Array<{
    id: string;
    title: string;
    description?: string | null;
    status: string;
  }>;
  secrets?: Array<{
    id: string;
    title: string;
    description?: string | null;
  }>;
}): ImpactAnalysisResult {
  const { input, scenes, relationships, plotThreads } = params;
  const oldNeedle = input.oldValue.trim().toLowerCase();
  const entityNeedle = input.entityName.trim().toLowerCase();

  const impactedScenes: ImpactedSceneHit[] = [];
  let introFlagged = false;

  for (const scene of scenes) {
    const blocks = extractTextBlocks(scene.screenplayBlocks);
    const headingLower = scene.heading.toLowerCase();
    const synopsisLower = (scene.synopsis ?? "").toLowerCase();

    let sceneHitAdded = false;

    for (const block of blocks) {
      const textLower = block.text.toLowerCase();
      if (textLower.includes(oldNeedle)) {
        const isDialogue =
          block.type === "dialogue" || block.type === "parenthetical";
        impactedScenes.push({
          sceneId: scene.id,
          sceneNumber: scene.sceneNumber,
          heading: scene.heading,
          reason: isDialogue ? "dialogue_reference" : "action_reference",
          excerpt: block.text.slice(0, 220),
          suggestedRevision: buildSuggestedRevision(
            block.text.slice(0, 220),
            input.oldValue,
            input.newValue,
          ),
        });
        sceneHitAdded = true;
        break;
      }
    }

    if (!sceneHitAdded && (headingLower.includes(oldNeedle) || synopsisLower.includes(oldNeedle))) {
      impactedScenes.push({
        sceneId: scene.id,
        sceneNumber: scene.sceneNumber,
        heading: scene.heading,
        reason: "location_context",
        excerpt: scene.synopsis || scene.heading,
        suggestedRevision: buildSuggestedRevision(
          scene.synopsis || scene.heading,
          input.oldValue,
          input.newValue,
        ),
      });
      sceneHitAdded = true;
    }

    // Also flag the character/entity's introduction scene if it mentions the entity
    if (!introFlagged && !sceneHitAdded) {
      const mentionsEntity =
        headingLower.includes(entityNeedle) ||
        synopsisLower.includes(entityNeedle) ||
        blocks.some((b) => b.text.toLowerCase().includes(entityNeedle));
      if (mentionsEntity) {
        introFlagged = true;
        impactedScenes.push({
          sceneId: scene.id,
          sceneNumber: scene.sceneNumber,
          heading: scene.heading,
          reason: "introduction",
          excerpt: `${input.entityName} is introduced here (${scene.heading}).`,
          suggestedRevision: `Verify ${input.entityName}'s introduction reflects "${input.attributeName}: ${input.newValue}" instead of "${input.oldValue}".`,
        });
      }
    }
  }

  const impactedRelationships: ImpactedRelationshipHit[] = [];
  for (const rel of relationships) {
    const combined = `${rel.description ?? ""} ${rel.dynamicArc ?? ""}`.trim();
    if (combined.toLowerCase().includes(oldNeedle)) {
      impactedRelationships.push({
        relationshipId: rel.id,
        relationshipType: rel.relationshipType,
        excerpt: combined.slice(0, 220),
        suggestedRevision: buildSuggestedRevision(
          combined.slice(0, 220),
          input.oldValue,
          input.newValue,
        ),
      });
    }
  }

  const impactedPlotThreads: ImpactedPlotThreadHit[] = [];
  for (const thread of plotThreads) {
    const combined = `${thread.title} ${thread.description ?? ""}`.trim();
    if (combined.toLowerCase().includes(oldNeedle)) {
      impactedPlotThreads.push({
        threadId: thread.id,
        title: thread.title,
        status: thread.status,
        excerpt: combined.slice(0, 220),
        suggestedRevision: buildSuggestedRevision(
          combined.slice(0, 220),
          input.oldValue,
          input.newValue,
        ),
      });
    }
  }

  const totalAffectedItems =
    impactedScenes.length +
    impactedRelationships.length +
    impactedPlotThreads.length;

  return {
    summary: `Changing ${input.entityName}'s ${input.attributeName} from "${input.oldValue}" to "${input.newValue}" affects ${impactedScenes.length} scene(s), ${impactedRelationships.length} relationship(s), and ${impactedPlotThreads.length} plot thread(s). No text was auto-modified.`,
    autoModified: false,
    impactedScenes,
    impactedRelationships,
    impactedPlotThreads,
    totalAffectedItems,
  };
}
