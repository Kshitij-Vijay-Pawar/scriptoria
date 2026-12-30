import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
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
  timelineEvents,
  type VisualBoard,
  type VisualBoardType,
} from "@/lib/db/schema";
import { getDecryptedActiveKey } from "@/lib/ai/byok/key-vault.service";
import {
  parseCopilotMessage,
  type CopilotAction,
} from "@/lib/ai/copilot-actions";
import { retrieveRelevantMemories } from "@/lib/ai/memory/memory-retrieval.service";
import { streamGeminiText } from "@/lib/ai/providers/gemini.provider";
import type {
  BoardDrawEdge,
  BoardDrawingSpec,
  BoardDrawNode,
} from "@/lib/boards/ai-board-layout";
import { listProjectBoards } from "@/lib/boards/board.service";
import { checkRateLimit } from "@/lib/redis/rate-limit";

const drawRequestSchema = z.object({
  projectId: z.string().uuid(),
  activeBoardId: z.string().uuid().optional().nullable(),
  prompt: z.string().trim().min(1).max(3000),
});

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_BOARD_TYPES = new Set<VisualBoardType>([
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

async function resolveUserByokKey(userId: string) {
  for (const provider of ["gemini", "openai", "openrouter", "custom"] as const) {
    const key = await getDecryptedActiveKey(userId, provider);
    if (key) {
      return {
        provider,
        apiKey: key.apiKey,
        baseUrl: key.baseUrl,
      };
    }
  }
  return { provider: null, apiKey: null, baseUrl: null };
}

function sanitizeJsonText(text: string): string {
  return text.replace(/,\s*([}\]])/g, "$1");
}

function extractIndividualObjects(
  raw: string,
  predicate: (obj: Record<string, unknown>) => boolean,
): Record<string, unknown>[] {
  const results: Record<string, unknown>[] = [];
  let depth = 0;
  let inString = false;
  let escape = false;
  let start = -1;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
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
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start !== -1) {
        const candidate = sanitizeJsonText(raw.slice(start, i + 1));
        try {
          const parsed = JSON.parse(candidate) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            if (predicate(parsed as Record<string, unknown>)) {
              results.push(parsed as Record<string, unknown>);
            }
          }
        } catch {
          // ignore malformed fragment
        }
        start = -1;
      }
    }
  }
  return results;
}

function normalizeDrawingSpec(raw: unknown): BoardDrawingSpec | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const rec = raw as Record<string, unknown>;
  const rawNodes = Array.isArray(rec.nodes) ? rec.nodes : [];
  const rawEdges = Array.isArray(rec.edges) ? rec.edges : [];

  const nodes: BoardDrawNode[] = rawNodes
    .filter(
      (n): n is Record<string, unknown> =>
        Boolean(n && typeof n === "object" && typeof (n as { label?: unknown }).label === "string"),
    )
    .map((n, idx) => ({
      id: typeof n.id === "string" && n.id.trim() ? n.id.trim() : `n${idx + 1}`,
      label: String(n.label).trim(),
      subtitle: typeof n.subtitle === "string" ? n.subtitle.trim() : undefined,
      shape: typeof n.shape === "string" ? (n.shape as BoardDrawNode["shape"]) : "rectangle",
      color: typeof n.color === "string" ? n.color : undefined,
      group: typeof n.group === "string" ? n.group.trim() : undefined,
      kind: typeof n.kind === "string" ? (n.kind as BoardDrawNode["kind"]) : undefined,
      badge: typeof n.badge === "string" ? n.badge : undefined,
    }));

  if (nodes.length === 0) return undefined;

  const edges: BoardDrawEdge[] = rawEdges
    .filter(
      (e): e is Record<string, unknown> =>
        Boolean(
          e &&
            typeof e === "object" &&
            (typeof (e as { from?: unknown }).from === "string" ||
              typeof (e as { source?: unknown }).source === "string") &&
            (typeof (e as { to?: unknown }).to === "string" ||
              typeof (e as { target?: unknown }).target === "string"),
        ),
    )
    .map((e) => ({
      from: String(e.from ?? e.source).trim(),
      to: String(e.to ?? e.target).trim(),
      label: typeof e.label === "string" ? e.label.trim() : undefined,
      dashed: Boolean(e.dashed ?? e.isSecret),
      color: typeof e.color === "string" ? e.color : undefined,
    }));

  return {
    mode: rec.mode === "replace" ? "replace" : "append",
    nodes,
    edges,
  };
}

function resolveTargetBoard(
  rawId: unknown,
  rawTitle: unknown,
  activeBoard: VisualBoard | null,
  projectBoards: VisualBoard[],
): VisualBoard | null {
  if (typeof rawId === "string" && UUID_RE.test(rawId.trim())) {
    const byId = projectBoards.find((b) => b.id === rawId.trim());
    if (byId) return byId;
  }
  if (typeof rawTitle === "string" && rawTitle.trim()) {
    const needle = rawTitle.trim().toLowerCase();
    const byTitle = projectBoards.find(
      (b) => b.title.trim().toLowerCase() === needle,
    );
    if (byTitle) return byTitle;
  }
  return activeBoard ?? projectBoards[0] ?? null;
}

/**
 * Resiliently extracts board actions from LLM output even if the model used
 * relaxed JSON, omitted `type`, used action synonyms, or got truncated.
 */
function extractBoardActionsResilient(
  fullText: string,
  activeBoard: VisualBoard | null,
  projectBoards: VisualBoard[],
): { prose: string; actions: CopilotAction[] } {
  const parsed = parseCopilotMessage(fullText);
  const directActions = parsed.actions.filter(
    (a): a is Extract<CopilotAction, { type: "create_board" | "update_board" | "delete_board" }> =>
      a.type === "create_board" ||
      a.type === "update_board" ||
      a.type === "delete_board",
  );

  // Repair boardIds on direct actions if LLM output a non-UUID placeholder
  if (directActions.length > 0) {
    const repaired = directActions
      .map((act): CopilotAction | null => {
        if (act.type === "create_board") {
          return {
            ...act,
            drawing: act.drawing ? normalizeDrawingSpec(act.drawing) : undefined,
          };
        }
        const resolved = resolveTargetBoard(
          act.boardId,
          act.boardTitle,
          activeBoard,
          projectBoards,
        );
        if (!resolved) return null;
        if (act.type === "update_board") {
          return {
            ...act,
            boardId: resolved.id,
            boardTitle: resolved.title,
            drawing: act.drawing ? normalizeDrawingSpec(act.drawing) : undefined,
          };
        }
        return {
          ...act,
          boardId: resolved.id,
          boardTitle: resolved.title,
        };
      })
      .filter((a): a is CopilotAction => a !== null);

    if (repaired.length > 0) {
      return { prose: parsed.prose, actions: repaired };
    }
  }

  // Fallback 1: Look for any fenced block or raw JSON body in fullText
  const fenceMatch = /```(?:scriptoria-actions|json|[a-z_-]*)\s*\r?\n?([\s\S]*?)(?:```|$)/i.exec(
    fullText,
  );
  const prose = fenceMatch
    ? fullText.slice(0, fenceMatch.index).trim()
    : parsed.prose.trim();
  const jsonSource = fenceMatch ? fenceMatch[1]! : fullText;
  const cleaned = sanitizeJsonText(jsonSource.trim());

  // Try parsing cleaned JSON as object or array
  const candidateObjects: Record<string, unknown>[] = [];
  try {
    const obj = JSON.parse(cleaned) as unknown;
    if (Array.isArray(obj)) {
      for (const item of obj) {
        if (item && typeof item === "object") {
          candidateObjects.push(item as Record<string, unknown>);
        }
      }
    } else if (obj && typeof obj === "object") {
      const rec = obj as Record<string, unknown>;
      if (Array.isArray(rec.actions)) {
        for (const item of rec.actions) {
          if (item && typeof item === "object") {
            candidateObjects.push(item as Record<string, unknown>);
          }
        }
      } else {
        candidateObjects.push(rec);
      }
    }
  } catch {
    // Recover top-level objects
    const topObjs = extractIndividualObjects(
      cleaned,
      (o) =>
        typeof o.type === "string" ||
        Array.isArray(o.nodes) ||
        Boolean(o.drawing && typeof o.drawing === "object"),
    );
    candidateObjects.push(...topObjs);
  }

  const actions: CopilotAction[] = [];
  for (const item of candidateObjects) {
    const rawType = typeof item.type === "string" ? item.type.toLowerCase() : "";
    const drawing = normalizeDrawingSpec(item.drawing ?? item);

    if (
      rawType === "create_board" ||
      rawType === "new_board" ||
      rawType === "add_board"
    ) {
      const bt =
        typeof item.boardType === "string" &&
        VALID_BOARD_TYPES.has(item.boardType as VisualBoardType)
          ? (item.boardType as VisualBoardType)
          : "main";
      actions.push({
        type: "create_board",
        title:
          typeof item.title === "string" && item.title.trim()
            ? item.title.trim()
            : "New Story Board",
        boardType: bt,
        drawing,
        summary:
          typeof item.summary === "string"
            ? item.summary
            : "Create new visual board",
      });
    } else if (rawType === "delete_board" || rawType === "remove_board") {
      const target = resolveTargetBoard(
        item.boardId,
        item.boardTitle ?? item.title,
        null,
        projectBoards,
      );
      if (target) {
        actions.push({
          type: "delete_board",
          boardId: target.id,
          boardTitle: target.title,
          summary:
            typeof item.summary === "string"
              ? item.summary
              : `Delete board "${target.title}"`,
        });
      }
    } else if (
      rawType === "update_board" ||
      rawType === "draw" ||
      rawType === "draw_board" ||
      rawType === "edit_board" ||
      drawing
    ) {
      const target = resolveTargetBoard(
        item.boardId,
        item.boardTitle ?? item.title,
        activeBoard,
        projectBoards,
      );
      if (target && (drawing || typeof item.newTitle === "string")) {
        actions.push({
          type: "update_board",
          boardId: target.id,
          boardTitle: target.title,
          newTitle:
            typeof item.newTitle === "string" ? item.newTitle.trim() : undefined,
          drawing,
          summary:
            typeof item.summary === "string"
              ? item.summary
              : `Draw diagram on "${target.title}"`,
        });
      }
    }
  }

  if (actions.length > 0) {
    return { prose, actions };
  }

  // Fallback 2: Truncated JSON recovery — salvage individual node & edge objects!
  const nodesIdx = jsonSource.indexOf('"nodes"');
  if (nodesIdx !== -1 && activeBoard) {
    const edgesIdx = jsonSource.indexOf('"edges"');
    const nodesSlice =
      edgesIdx > nodesIdx
        ? jsonSource.slice(nodesIdx, edgesIdx)
        : jsonSource.slice(nodesIdx);
    const edgesSlice = edgesIdx !== -1 ? jsonSource.slice(edgesIdx) : "";

    const rawNodes = extractIndividualObjects(
      nodesSlice,
      (o) => typeof o.label === "string" && o.label.trim().length > 0,
    );
    const rawEdges = edgesSlice
      ? extractIndividualObjects(
          edgesSlice,
          (o) =>
            (typeof o.from === "string" || typeof o.source === "string") &&
            (typeof o.to === "string" || typeof o.target === "string"),
        )
      : [];

    const salvaged = normalizeDrawingSpec({
      mode: "append",
      nodes: rawNodes,
      edges: rawEdges,
    });
    if (salvaged && salvaged.nodes.length > 0) {
      return {
        prose,
        actions: [
          {
            type: "update_board",
            boardId: activeBoard.id,
            boardTitle: activeBoard.title,
            drawing: salvaged,
            summary: `Draw ${salvaged.nodes.length} items on "${activeBoard.title}"`,
          },
        ],
      };
    }
  }

  return { prose, actions: [] };
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth();

    const rate = await checkRateLimit({
      key: `ai:board-draw:${user.id}`,
      limit: 20,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "AI rate limit reached. Please wait a moment and try again." },
        { status: 429 },
      );
    }

    const body: unknown = await request.json();
    const parsed = drawRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { projectId, activeBoardId, prompt } = parsed.data;
    await requireProjectAccess(projectId, user.id, "editor");

    const [
      memories,
      projectBoards,
      projectCharacters,
      projectLocations,
      projectTimeline,
      projectScripts,
      byok,
    ] = await Promise.all([
      retrieveRelevantMemories({ projectId, userId: user.id, queryText: prompt }),
      listProjectBoards(projectId, user.id),
      db
        .select()
        .from(characters)
        .where(eq(characters.projectId, projectId))
        .orderBy(asc(characters.createdAt)),
      db
        .select()
        .from(locations)
        .where(eq(locations.projectId, projectId))
        .orderBy(asc(locations.createdAt)),
      db
        .select()
        .from(timelineEvents)
        .where(eq(timelineEvents.projectId, projectId))
        .orderBy(asc(timelineEvents.orderIndex)),
      db
        .select({ id: scripts.id, title: scripts.title })
        .from(scripts)
        .where(eq(scripts.projectId, projectId))
        .limit(1),
      resolveUserByokKey(user.id),
    ]);

    let scriptOutline = "";
    const mainScript = projectScripts[0];
    if (mainScript) {
      const [scriptActs, scriptScenes] = await Promise.all([
        db
          .select()
          .from(acts)
          .where(eq(acts.scriptId, mainScript.id))
          .orderBy(asc(acts.orderIndex)),
        db
          .select({
            id: scenes.id,
            actId: scenes.actId,
            heading: scenes.heading,
            synopsis: scenes.synopsis,
          })
          .from(scenes)
          .where(eq(scenes.scriptId, mainScript.id))
          .orderBy(asc(scenes.orderIndex)),
      ]);

      scriptOutline = scriptActs
        .map((act) => {
          const actScenes = scriptScenes
            .filter((s) => s.actId === act.id)
            .map((s) => `  - ${s.heading}${s.synopsis ? `: ${s.synopsis}` : ""}`)
            .join("\n");
          return `### ${act.title}\n${actScenes || "  (no scenes yet)"}`;
        })
        .join("\n");
    }

    const activeBoard =
      projectBoards.find((b) => b.id === activeBoardId) ?? projectBoards[0] ?? null;

    const systemPrompt = [
      "You are Scriptoria Visual Board AI, an expert visual story architect.",
      "The writer is on the Visual Story Boards workspace and wants you to draw a visual diagram on a board, create a new board, update an existing board, or delete a board.",
      "CRITICAL REQUIREMENT: You MUST include ONE fenced block labeled ```scriptoria-actions containing a strictly valid JSON array (no trailing commas, no comments) with at least one board action object.",
      `Exact JSON format required:
1) Write ONE short sentence explaining what you are proposing.
2) Immediately follow with:
\`\`\`scriptoria-actions
[
  {
    "type": "update_board",
    "boardId": "${activeBoard?.id ?? "<exact board uuid>"}",
    "boardTitle": "${activeBoard?.title ?? "Main Board"}",
    "summary": "Draw diagram on ${activeBoard?.title ?? "Main Board"}",
    "drawing": {
      "mode": "append",
      "nodes": [
        { "id": "n1", "label": "Node Name", "subtitle": "Role or beat", "shape": "rectangle", "color": "blue", "group": "Group 1", "kind": "character" },
        { "id": "n2", "label": "Second Node", "subtitle": "Conflict or event", "shape": "diamond", "color": "rose", "group": "Group 2", "kind": "event" }
      ],
      "edges": [
        { "from": "n1", "to": "n2", "label": "investigates", "dashed": false }
      ]
    }
  }
]
\`\`\`
Other supported action types in the array:
- Create a new board:
  { "type": "create_board", "title": "Board Title", "boardType": "main" | "relationship" | "conspiracy" | "flowchart" | "story_arc" | "mood", "summary": "...", "drawing": { "mode": "replace", "nodes": [...], "edges": [...] } }
- Delete an existing board:
  { "type": "delete_board", "boardId": "<exact board uuid>", "boardTitle": "<title>", "summary": "..." }

Keep diagrams clean and readable: 5 to 14 well-structured nodes grouped into 2-4 columns via \`group\`, connected by clear labeled \`edges\`. Valid colors: "blue", "emerald", "amber", "rose", "violet", "slate". Valid shapes: "rectangle", "diamond", "ellipse", "sticky".`,
    ].join("\n\n");

    const sections: string[] = [];
    if (memories.length > 0) {
      sections.push(
        `## Project Memory\n${memories.map((m) => `- (${m.memoryType}): ${m.content}`).join("\n")}`,
      );
    }
    if (projectCharacters.length > 0) {
      sections.push(
        `## Characters\n${projectCharacters
          .map((c) => `- ${c.name} (${c.role})${c.arc ? ` | Arc: ${c.arc}` : ""}`)
          .join("\n")}`,
      );
    }
    if (projectLocations.length > 0) {
      sections.push(
        `## Locations\n${projectLocations
          .map((l) => `- ${l.interiorExterior}. ${l.name}`)
          .join("\n")}`,
      );
    }
    if (projectTimeline.length > 0) {
      sections.push(
        `## Timeline\n${projectTimeline
          .map((e, i) => `- #${i + 1} ${e.storyDate ? `[${e.storyDate}] ` : ""}${e.title}`)
          .join("\n")}`,
      );
    }
    if (scriptOutline) {
      sections.push(`## Screenplay Outline\n${scriptOutline}`);
    }
    sections.push(
      `## Project Visual Boards\n${projectBoards
        .map((b) => {
          const isCurrent = activeBoard?.id === b.id;
          return `- [id=${b.id}] ${b.title} (type=${b.boardType}, engine=${b.engine})${isCurrent ? " [ACTIVE BOARD]" : ""}`;
        })
        .join("\n")}`,
    );
    sections.push(`## Writer Request\n${prompt}`);

    let fullText = "";
    const generator = streamGeminiText({
      systemPrompt,
      userPrompt: sections.join("\n\n"),
      byokProvider: byok.provider,
      byokApiKey: byok.apiKey,
      byokBaseUrl: byok.baseUrl,
      signal: request.signal,
    });

    while (true) {
      const next = await generator.next();
      if (next.done) break;
      fullText += next.value;
    }

    const extracted = extractBoardActionsResilient(
      fullText,
      activeBoard,
      projectBoards,
    );

    if (extracted.actions.length === 0) {
      return NextResponse.json(
        {
          prose: extracted.prose || null,
          actions: [],
          error:
            "AI responded with text only and did not produce a valid board diagram. Please click Send again or refine your /draw prompt.",
        },
        { status: 200 },
      );
    }

    return NextResponse.json({
      prose: extracted.prose,
      actions: extracted.actions,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
