import type { BoardDrawingSpec } from "@/lib/boards/ai-board-layout";
import type { VisualBoardType } from "@/lib/db/schema/boards";

export type CopilotAction =
  | {
      type: "update_scene";
      sceneId: string;
      sceneHeading?: string;
      summary: string;
      mode: "patch" | "replace";
      findText?: string;
      replaceText?: string;
      newContent?: string;
    }
  | {
      type: "create_scene";
      actId?: string;
      actTitle?: string;
      sequenceId?: string;
      sequenceTitle?: string;
      heading: string;
      content: string;
      summary: string;
    }
  | {
      type: "delete_scene";
      sceneId: string;
      sceneHeading?: string;
      summary: string;
    }
  | {
      type: "create_act";
      actId?: string;
      title: string;
      sequenceTitle?: string;
      summary: string;
    }
  | {
      type: "delete_act";
      actId: string;
      actTitle?: string;
      summary: string;
    }
  | {
      type: "create_sequence";
      actId?: string;
      actTitle?: string;
      title: string;
      summary: string;
    }
  | {
      type: "delete_sequence";
      sequenceId: string;
      sequenceTitle?: string;
      summary: string;
    }
  | {
      type: "create_character";
      name: string;
      role?: "protagonist" | "antagonist" | "supporting" | "minor";
      age?: string;
      logline?: string;
      bio?: string;
      arc?: string;
      voiceNotes?: string;
      motivation?: string;
      goals?: string;
      fears?: string;
      secrets?: string;
      summary: string;
    }
  | {
      type: "update_character";
      characterId: string;
      name?: string;
      role?: "protagonist" | "antagonist" | "supporting" | "minor";
      age?: string;
      logline?: string;
      bio?: string;
      arc?: string;
      voiceNotes?: string;
      motivation?: string;
      goals?: string;
      fears?: string;
      secrets?: string;
      summary: string;
    }
  | {
      type: "delete_character";
      characterId: string;
      name?: string;
      summary: string;
    }
  | {
      type: "create_location";
      name: string;
      interiorExterior?: "INT" | "EXT" | "INT/EXT";
      timeOfDayDefault?: string;
      description?: string;
      atmosphereNotes?: string;
      summary: string;
    }
  | {
      type: "update_location";
      locationId: string;
      name?: string;
      interiorExterior?: "INT" | "EXT" | "INT/EXT";
      timeOfDayDefault?: string;
      description?: string;
      atmosphereNotes?: string;
      summary: string;
    }
  | {
      type: "delete_location";
      locationId: string;
      name?: string;
      summary: string;
    }
  | {
      type: "create_timeline_event";
      title: string;
      description?: string;
      storyDate?: string;
      orderIndex?: number;
      linkedSceneId?: string | null;
      summary: string;
    }
  | {
      type: "update_timeline_event";
      eventId: string;
      title?: string;
      description?: string;
      storyDate?: string;
      orderIndex?: number;
      linkedSceneId?: string | null;
      summary: string;
    }
  | {
      type: "delete_timeline_event";
      eventId: string;
      title?: string;
      summary: string;
    }
  | {
      type: "create_board";
      title: string;
      boardType?: VisualBoardType;
      drawing?: BoardDrawingSpec;
      summary: string;
    }
  | {
      type: "update_board";
      boardId: string;
      boardTitle?: string;
      newTitle?: string;
      drawing?: BoardDrawingSpec;
      summary: string;
    }
  | {
      type: "delete_board";
      boardId: string;
      boardTitle?: string;
      summary: string;
    };

export type CopilotStepStatus = "pending" | "in_progress" | "done" | "error";

export interface CopilotServerStep {
  id: string;
  label: string;
  status: CopilotStepStatus;
  detail?: string;
}

export interface CopilotPlanTask {
  id: string;
  title: string;
  type?:
    | "memory"
    | "scene"
    | "act"
    | "sequence"
    | "character"
    | "location"
    | "timeline"
    | "board"
    | "review"
    | "analysis";
}

export interface CopilotMemoryOperation {
  op: "add" | "update" | "delete";
  memoryId?: string;
  memoryType?: "canonical" | "character" | "scene" | "decision" | "semantic" | "conversation";
  content?: string;
  reason?: string;
}

export interface MemoryApplySummaryItem {
  op: "add" | "update" | "delete";
  memoryId: string;
  memoryType: string;
  content: string;
  reason?: string;
}

export interface MemoryApplySummary {
  added: number;
  updated: number;
  deleted: number;
  items: MemoryApplySummaryItem[];
}

export interface ParsedCopilotMessage {
  prose: string;
  steps: CopilotServerStep[];
  plan: CopilotPlanTask[];
  hasPendingPlanBlock: boolean;
  memoryOps: CopilotMemoryOperation[];
  hasPendingMemoryBlock: boolean;
  memoryApplied: MemoryApplySummary | null;
  actions: CopilotAction[];
  hasPendingActionBlock: boolean;
}

const VALID_ACTION_TYPES = new Set([
  "update_scene",
  "create_scene",
  "delete_scene",
  "create_act",
  "delete_act",
  "create_sequence",
  "delete_sequence",
  "create_character",
  "update_character",
  "delete_character",
  "create_location",
  "update_location",
  "delete_location",
  "create_timeline_event",
  "update_timeline_event",
  "delete_timeline_event",
  "create_board",
  "update_board",
  "delete_board",
]);

const VALID_MEMORY_OPS = new Set(["add", "update", "delete"]);

function isCopilotAction(item: unknown): item is CopilotAction {
  return Boolean(
    item &&
      typeof item === "object" &&
      typeof (item as { type?: unknown }).type === "string" &&
      VALID_ACTION_TYPES.has((item as { type: string }).type),
  );
}

function isCopilotPlanTask(item: unknown): item is CopilotPlanTask {
  return Boolean(
    item &&
      typeof item === "object" &&
      typeof (item as { title?: unknown }).title === "string" &&
      (item as { title: string }).title.trim().length > 0,
  );
}

function isCopilotMemoryOperation(item: unknown): item is CopilotMemoryOperation {
  return Boolean(
    item &&
      typeof item === "object" &&
      typeof (item as { op?: unknown }).op === "string" &&
      VALID_MEMORY_OPS.has((item as { op: string }).op),
  );
}

function sanitizeRelaxedJson(input: string): string {
  // Remove trailing commas before closing } or ]
  return input.replace(/,\s*([}\]])/g, "$1");
}

/**
 * Extracts valid typed objects from a complete or partially-truncated JSON array.
 */
function parseJsonArrayResilient<T>(
  jsonBody: string,
  guard: (item: unknown) => item is T,
  wrapperKey?: string,
): T[] {
  const trimmed = sanitizeRelaxedJson(jsonBody.trim());
  if (!trimmed) return [];

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : wrapperKey &&
          parsed &&
          typeof parsed === "object" &&
          Array.isArray((parsed as Record<string, unknown>)[wrapperKey])
        ? ((parsed as Record<string, unknown>)[wrapperKey] as unknown[])
        : [parsed];
    const valid = list.filter(guard);
    if (valid.length > 0) return valid;
  } catch {
    // Fall through to object-by-object recovery for truncated JSON arrays
  }

  const recovered: T[] = [];
  let depth = 0;
  let inString = false;
  let escape = false;
  let objStart = -1;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]!;
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") {
      if (depth === 0) objStart = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && objStart !== -1) {
        const slice = trimmed.slice(objStart, i + 1);
        try {
          const obj = JSON.parse(slice) as unknown;
          if (guard(obj)) recovered.push(obj);
        } catch {
          // ignore malformed object
        }
        objStart = -1;
      }
    }
  }

  return recovered;
}

export function formatCopilotStepMarker(step: CopilotServerStep): string {
  return `<!--copilot-step:${JSON.stringify(step)}-->\n`;
}

export function formatCopilotMemoryAppliedMarker(
  summary: MemoryApplySummary,
): string {
  return `\n<!--copilot-memory-applied:${JSON.stringify(summary)}-->\n`;
}

function extractFencedBlock(
  text: string,
  tag: string,
): {
  remaining: string;
  body: string | null;
  isPending: boolean;
} {
  const regex = new RegExp(`\`\`\`${tag}\\s*\\r?\\n?`, "i");
  const match = regex.exec(text);
  if (!match) {
    return { remaining: text, body: null, isPending: false };
  }

  const startIdx = match.index;
  const before = text.slice(0, startIdx);
  const afterStart = text.slice(startIdx + match[0].length);
  const endIdx = afterStart.indexOf("```");

  if (endIdx === -1) {
    return {
      remaining: before.trimEnd(),
      body: afterStart,
      isPending: true,
    };
  }

  const body = afterStart.slice(0, endIdx).trim();
  const after = afterStart.slice(endIdx + 3);
  const remaining = `${before.trimEnd()}\n\n${after.trimStart()}`.trim();

  return {
    remaining,
    body,
    isPending: false,
  };
}

export function parseCopilotMessage(raw: string): ParsedCopilotMessage {
  let working = raw;

  // 1. Extract server step markers (deduplicating by step.id, keeping latest status)
  const stepMap = new Map<string, CopilotServerStep>();
  const stepOrder: string[] = [];
  working = working.replace(
    /<!--copilot-step:([\s\S]*?)-->\r?\n?/g,
    (_full, jsonStr: string) => {
      try {
        const parsed = JSON.parse(jsonStr) as CopilotServerStep;
        if (parsed && typeof parsed.id === "string" && typeof parsed.label === "string") {
          if (!stepMap.has(parsed.id)) {
            stepOrder.push(parsed.id);
          }
          stepMap.set(parsed.id, parsed);
        }
      } catch {
        // ignore malformed marker
      }
      return "";
    },
  );
  const steps = stepOrder
    .map((id) => stepMap.get(id))
    .filter((s): s is CopilotServerStep => Boolean(s));

  // 2. Extract server memory-applied marker
  let memoryApplied: MemoryApplySummary | null = null;
  working = working.replace(
    /\r?\n?<!--copilot-memory-applied:([\s\S]*?)-->\r?\n?/g,
    (_full, jsonStr: string) => {
      try {
        const parsed = JSON.parse(jsonStr) as MemoryApplySummary;
        if (parsed && typeof parsed.added === "number") {
          memoryApplied = parsed;
        }
      } catch {
        // ignore malformed marker
      }
      return "";
    },
  );

  // Also strip any incomplete trailing HTML comment marker while streaming
  working = working.replace(/<!--copilot-(?:step|memory-applied):[\s\S]*$/, "");

  // 3. Extract ```scriptoria-plan block
  const planBlock = extractFencedBlock(working, "scriptoria-plan");
  working = planBlock.remaining;
  const plan = planBlock.body
    ? parseJsonArrayResilient(planBlock.body, isCopilotPlanTask, "tasks").map(
        (t, idx) => ({
          id: t.id || `task-${idx + 1}`,
          title: t.title.trim(),
          type: t.type,
        }),
      )
    : [];

  // 4. Extract ```scriptoria-memory block
  const memoryBlock = extractFencedBlock(working, "scriptoria-memory");
  working = memoryBlock.remaining;
  const memoryOps = memoryBlock.body
    ? parseJsonArrayResilient(
        memoryBlock.body,
        isCopilotMemoryOperation,
        "operations",
      )
    : [];

  // 5. Extract ```scriptoria-actions OR fallback ```json actions block
  const fenceRegex = /```(?:scriptoria-actions|json)\s*\r?\n?/i;
  const match = fenceRegex.exec(working);
  if (!match) {
    return {
      prose: working.trim(),
      steps,
      plan,
      hasPendingPlanBlock: planBlock.isPending,
      memoryOps,
      hasPendingMemoryBlock: memoryBlock.isPending,
      memoryApplied,
      actions: [],
      hasPendingActionBlock: false,
    };
  }

  const startIdx = match.index;
  const prose = working.slice(0, startIdx).trimEnd();
  const afterStart = working.slice(startIdx + match[0].length);
  const endIdx = afterStart.indexOf("```");

  if (endIdx === -1) {
    const recovered = parseJsonArrayResilient(
      afterStart,
      isCopilotAction,
      "actions",
    );
    const looksLikeActions =
      match[0].toLowerCase().includes("scriptoria-actions") ||
      recovered.length > 0 ||
      /"type"\s*:\s*"(?:update_scene|create_scene|delete_scene|create_act|delete_act|create_sequence|delete_sequence|create_character|update_character|delete_character|create_location|update_location|delete_location|create_timeline_event|update_timeline_event|delete_timeline_event|create_board|update_board|delete_board)"/.test(
        afterStart,
      );

    if (!looksLikeActions) {
      return {
        prose: working.trim(),
        steps,
        plan,
        hasPendingPlanBlock: planBlock.isPending,
        memoryOps,
        hasPendingMemoryBlock: memoryBlock.isPending,
        memoryApplied,
        actions: [],
        hasPendingActionBlock: false,
      };
    }

    return {
      prose: prose.trim(),
      steps,
      plan,
      hasPendingPlanBlock: planBlock.isPending,
      memoryOps,
      hasPendingMemoryBlock: memoryBlock.isPending,
      memoryApplied,
      actions: recovered,
      hasPendingActionBlock: true,
    };
  }

  const jsonBody = afterStart.slice(0, endIdx).trim();
  const trailing = afterStart.slice(endIdx + 3).trim();
  const combinedProse = trailing ? `${prose}\n\n${trailing}`.trim() : prose.trim();
  const actions = parseJsonArrayResilient(jsonBody, isCopilotAction, "actions");

  if (
    actions.length === 0 &&
    !match[0].toLowerCase().includes("scriptoria-actions")
  ) {
    return {
      prose: working.trim(),
      steps,
      plan,
      hasPendingPlanBlock: planBlock.isPending,
      memoryOps,
      hasPendingMemoryBlock: memoryBlock.isPending,
      memoryApplied,
      actions: [],
      hasPendingActionBlock: false,
    };
  }

  return {
    prose: combinedProse,
    steps,
    plan,
    hasPendingPlanBlock: planBlock.isPending,
    memoryOps,
    hasPendingMemoryBlock: memoryBlock.isPending,
    memoryApplied,
    actions,
    hasPendingActionBlock: false,
  };
}

interface TiptapLikeNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: TiptapLikeNode[];
}

function extractInlineText(node: TiptapLikeNode): string {
  if (node.type === "entityMention") {
    return typeof node.attrs?.label === "string" ? node.attrs.label : "";
  }
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractInlineText).join("");
}

export function extractScenePlainText(
  screenplayBlocks: Record<string, unknown> | null | undefined,
): string {
  const doc = screenplayBlocks as unknown as TiptapLikeNode | undefined;
  const blocks = Array.isArray(doc?.content) ? doc.content : [];
  return blocks
    .map((b) => {
      const text = extractInlineText(b).trim();
      if (!text) return "";
      if (
        b.type === "sceneHeading" ||
        b.type === "character" ||
        b.type === "transition"
      ) {
        return text.toUpperCase();
      }
      return text;
    })
    .filter(Boolean)
    .join("\n");
}

/**
 * Applies a targeted patch (`findText` -> `replaceText`) to existing scene text.
 * Falls back to normalized-whitespace line matching if exact substring match misses.
 */
export function applyPatchToText(
  original: string,
  findText: string,
  replaceText: string,
): { updated: string; matched: boolean } {
  if (!findText.trim()) {
    return {
      updated: original
        ? `${original.trimEnd()}\n${replaceText.trim()}`
        : replaceText.trim(),
      matched: true,
    };
  }

  if (original.includes(findText)) {
    return {
      updated: original.replace(findText, replaceText),
      matched: true,
    };
  }

  // Case-insensitive / trimmed-line fallback
  const origLines = original.split("\n");
  const findLines = findText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (findLines.length > 0) {
    for (let i = 0; i <= origLines.length - findLines.length; i++) {
      let allMatch = true;
      for (let j = 0; j < findLines.length; j++) {
        if (
          origLines[i + j]?.trim().toLowerCase() !== findLines[j]?.toLowerCase()
        ) {
          allMatch = false;
          break;
        }
      }
      if (allMatch) {
        const before = origLines.slice(0, i);
        const after = origLines.slice(i + findLines.length);
        const replacementLines = replaceText ? replaceText.split("\n") : [];
        return {
          updated: [...before, ...replacementLines, ...after].join("\n"),
          matched: true,
        };
      }
    }
  }

  return { updated: original, matched: false };
}

export interface DiffLine {
  type: "same" | "removed" | "added";
  text: string;
}

/**
 * Clean line-level LCS diff for Previous Version vs New Version preview.
 */
export function computeLineDiff(
  beforeText: string,
  afterText: string,
): DiffLine[] {
  const a = beforeText ? beforeText.split("\n") : [];
  const b = afterText ? afterText.split("\n") : [];
  const m = a.length;
  const n = b.length;

  // Guard against huge tables
  if (m * n > 120_000) {
    return [
      ...a.map((text): DiffLine => ({ type: "removed", text })),
      ...b.map((text): DiffLine => ({ type: "added", text })),
    ];
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i]![j] = (dp[i + 1]?.[j + 1] ?? 0) + 1;
      } else {
        dp[i]![j] = Math.max(dp[i + 1]?.[j] ?? 0, dp[i]?.[j + 1] ?? 0);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: "same", text: a[i]! });
      i++;
      j++;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      result.push({ type: "removed", text: a[i]! });
      i++;
    } else {
      result.push({ type: "added", text: b[j]! });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: "removed", text: a[i]! });
    i++;
  }
  while (j < n) {
    result.push({ type: "added", text: b[j]! });
    j++;
  }
  return result;
}

const SCENE_HEADING_RE = /^(INT\.|EXT\.|INT\/EXT\.|EXT\/INT\.|I\/E\.)\s*/i;
const TRANSITION_RE =
  /^(CUT TO:|FADE IN:|FADE OUT\.|DISSOLVE TO:|SMASH CUT TO:|MATCH CUT TO:|TITLE CARD:)/i;
const SHOT_RE = /^(ANGLE ON|CLOSE ON|CLOSE UP|WIDE SHOT|POV|INSERT|TRACKING|PAN TO)\b/i;

/**
 * Converts plain screenplay text into structured TipTap screenplay blocks.
 */
export function plainTextToScreenplayDoc(
  text: string,
  fallbackHeading?: string,
): { doc: Record<string, unknown>; heading: string } {
  const rawLines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const blocks: Array<{ type: string; content: Array<{ type: "text"; text: string }> }> = [];
  let detectedHeading = fallbackHeading ?? "";
  let prevType = "";

  for (const line of rawLines) {
    let type = "action";

    if (line.startsWith("//")) {
      type = "note";
    } else if (SCENE_HEADING_RE.test(line)) {
      type = "sceneHeading";
      if (!detectedHeading) detectedHeading = line.toUpperCase();
    } else if (TRANSITION_RE.test(line)) {
      type = "transition";
    } else if (SHOT_RE.test(line)) {
      type = "shot";
    } else if (line.startsWith("(") && line.endsWith(")")) {
      type = "parenthetical";
    } else if (
      line === line.toUpperCase() &&
      /[A-Z]/.test(line) &&
      line.length <= 42 &&
      !line.endsWith(".") &&
      !line.endsWith("!") &&
      !line.endsWith("?")
    ) {
      type = "character";
    } else if (prevType === "character" || prevType === "parenthetical") {
      type = "dialogue";
    }

    blocks.push({
      type,
      content: [{ type: "text", text: line }],
    });
    prevType = type;
  }

  if (blocks.length === 0) {
    const h = detectedHeading || "INT. NEW SCENE - DAY";
    blocks.push({
      type: "sceneHeading",
      content: [{ type: "text", text: h }],
    });
    detectedHeading = h;
  } else if (blocks[0]?.type !== "sceneHeading" && fallbackHeading) {
    blocks.unshift({
      type: "sceneHeading",
      content: [{ type: "text", text: fallbackHeading }],
    });
    detectedHeading = fallbackHeading;
  }

  return {
    doc: { type: "doc", content: blocks },
    heading: detectedHeading || fallbackHeading || "UNTITLED SCENE",
  };
}
